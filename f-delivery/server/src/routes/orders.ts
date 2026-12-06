import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { AppError, auth, cleanText, h, requireRole } from '../auth';
import { notify, walletOp } from '../finance';
import { WalletTransactionType } from '../moneyTypes';
import { pushOrder, serializeOrder, getOrderFull, orderInclude, courierAccept, courierAdvance, confirmCardPayment, storeAdvance, cancelOrder, courierShare } from '../orders';

const r = Router();
r.use(auth);

async function nextOrderNumber(tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) {
  const agg = await tx.order.aggregate({ _max: { number: true } });
  return (agg._max.number ?? 1000) + 1;
}

const createSchema = z.object({
  storeId: z.string().min(1),
  items: z.array(z.object({ productId: z.string().min(1), qty: z.number().int().min(1).max(99) })).min(1, 'Корзина пуста').max(100),
  address: z.string().min(3, 'Укажите адрес доставки').max(300),
  comment: z.string().max(500).optional(),
  phone: z.string().max(30).optional(),
  paymentMethod: z.enum(['frp', 'cash', 'card']),
  currency: z.enum(['FRP', 'BYN', 'USD', 'RUB']).optional(),
});

// ─────────── Создание заказа (Заказчик) ───────────
r.post(
  '/',
  requireRole('customer'),
  h(async (req, res) => {
    const b = createSchema.parse(req.body);
    const store = await prisma.store.findUnique({ where: { id: b.storeId } });
    if (!store) throw new AppError(404, 'Магазин не найден');
    if (!store.open) throw new AppError(400, 'Магазин сейчас закрыт');

    const products = await prisma.product.findMany({ where: { id: { in: b.items.map((i) => i.productId) }, storeId: store.id } });
    if (products.length !== b.items.length) throw new AppError(400, 'Некоторые товары недоступны');
    const unavailable = products.find((p) => !p.available);
    if (unavailable) throw new AppError(400, `Товар «${unavailable.name}» закончился`);

    const items = b.items.map((i) => {
      const p = products.find((x) => x.id === i.productId)!;
      return { productId: p.id, name: p.name, price: p.price, qty: i.qty, image: p.image };
    });
    const itemsTotal = items.reduce((s, i) => s + i.price * i.qty, 0);
    const deliveryFee = store.deliveryFee;
    const total = itemsTotal + deliveryFee;

    if (b.paymentMethod === 'card') {
      const cur = b.currency ?? 'BYN';
      if (!['BYN', 'USD', 'RUB'].includes(cur)) throw new AppError(400, 'Для карты доступны валюты BYN, $ или RUB');
    }

    const order = await prisma.$transaction(async (tx) => {
      if (b.paymentMethod === 'frp') {
        const wallet = await tx.wallet.findUnique({ where: { userId: req.user!.id } });
        if (!wallet || wallet.balance < total)
          throw new AppError(400, `Недостаточно средств на кошельке: нужно ${total} FRP$, доступно ${wallet?.balance ?? 0} FRP$`);
        await walletOp(tx, {
          userId: req.user!.id,
          amount: -total,
          type: WalletTransactionType.order_payment,
          comment: `Оплата заказа №${(await nextOrderNumber(tx))}`,
        });
      }
      const number = await nextOrderNumber(tx);
      const o = await tx.order.create({
        data: {
          number,
          storeId: store.id,
          customerId: req.user!.id,
          createdById: req.user!.id,
          origin: 'customer',
          status: 'created',
          address: cleanText(b.address, 300),
          comment: cleanText(b.comment ?? '', 500),
          phone: cleanText(b.phone ?? '', 30) || null,
          paymentMethod: b.paymentMethod,
          currency: b.paymentMethod === 'card' ? (b.currency ?? 'BYN') : b.paymentMethod === 'frp' ? 'FRP' : 'BYN',
          itemsTotal,
          deliveryFee,
          total,
          items: { create: items },
        },
      });
      await tx.orderStatusEvent.create({ data: { orderId: o.id, status: 'created', byUserId: req.user!.id } });
      // уведомление магазину
      await notify(tx, store.companyId, `Новый заказ №${number}`, `${items.reduce((s, i) => s + i.qty, 0)} тов. на ${total} (${b.paymentMethod === 'frp' ? 'FRP$' : b.paymentMethod === 'cash' ? 'наличные' : 'карта'})`, 'order', `/company/orders`);
      return o;
    });

    await pushOrder(order.id);
    const full = await getOrderFull(order.id);
    res.status(201).json(serializeOrder(full!, req.user!.role, req.user!.id));
  }),
);

// ─────────── Список заказов по роли ───────────
r.get(
  '/',
  h(async (req, res) => {
    const user = req.user!;
    const where =
      user.role === 'customer' ? { customerId: user.id } :
      user.role === 'courier' ? { courierId: user.id } :
      user.role === 'company' ? { store: { companyId: user.id } } :
      {};
    const orders = await prisma.order.findMany({
      where,
      include: { store: { select: { name: true, logo: true } }, items: true, review: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json(orders.map((o) => ({ ...o, statusLabel: o.status })));
  }),
);

// ─────────── Лента доступных заказов (Курьер) ───────────
r.get(
  '/feed',
  requireRole('courier'),
  h(async (req, res) => {
    const orders = await prisma.order.findMany({
      where: { status: 'searching', courierId: null },
      include: { store: { select: { name: true, logo: true, category: true, deliveryMinutes: true } }, items: true },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });
    res.json(orders);
  }),
);

// ─────────── Детали заказа ───────────
r.get(
  '/:id',
  h(async (req, res) => {
    const order = await getOrderFull(req.params.id);
    if (!order) throw new AppError(404, 'Заказ не найден');
    const u = req.user!;
    const allowed =
      u.role === 'admin' ||
      order.customerId === u.id ||
      order.courierId === u.id ||
      order.store.company.id === u.id ||
      (u.role === 'courier' && order.status === 'searching');
    if (!allowed) throw new AppError(403, 'Нет доступа к этому заказу');
    res.json(serializeOrder(order, u.role, u.id));
  }),
);

// ─────────── Действия со статусами ───────────
r.post('/:id/accept', requireRole('company', 'admin'), h(async (req, res) => {
  await storeAdvance(req.params.id, req.user!, 'accept');
  res.json({ ok: true });
}));
r.post('/:id/prepare', requireRole('company', 'admin'), h(async (req, res) => {
  await storeAdvance(req.params.id, req.user!, 'prepare');
  res.json({ ok: true });
}));
r.post('/:id/ready', requireRole('company', 'admin'), h(async (req, res) => {
  await storeAdvance(req.params.id, req.user!, 'ready');
  res.json({ ok: true });
}));

// Назначение курьера вручную (Кампания/админ)
r.post('/:id/assign', requireRole('company', 'admin'), h(async (req, res) => {
  const { courierId } = z.object({ courierId: z.string().min(1) }).parse(req.body);
  const order = await prisma.order.findUnique({ where: { id: req.params.id }, include: { store: true } });
  if (!order) throw new AppError(404, 'Заказ не найден');
  if (req.user!.role === 'company' && order.store.companyId !== req.user!.id) throw new AppError(403, 'Это не заказ вашего магазина');
  if (!['searching', 'ready'].includes(order.status)) throw new AppError(400, 'Назначить курьера можно на этапе поиска курьера');
  const courier = await prisma.user.findUnique({ where: { id: courierId } });
  if (!courier || courier.role !== 'courier' || courier.blocked) throw new AppError(404, 'Курьер не найден');
  const isCard = order.paymentMethod === 'card';
  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: order.id },
      data: { courierId, status: isCard ? 'awaiting_payment' : 'courier_accepted', searchDeadline: null, paymentConfirmed: !isCard },
    });
    await tx.orderStatusEvent.create({ data: { orderId: order.id, status: 'courier_accepted', byUserId: req.user!.id, note: 'Назначен вручную' } });
    await notify(tx, courierId, `Вам назначен заказ №${order.number}`, order.address, 'order', `/courier/orders`);
    if (order.customerId) await notify(tx, order.customerId, `Курьер ${courier.name} назначен на заказ №${order.number}`, '', 'order', `/orders/${order.id}`);
  });
  await pushOrder(order.id);
  res.json({ ok: true });
}));

// Курьер принимает заказ из ленты
r.post('/:id/courier-accept', requireRole('courier'), h(async (req, res) => {
  await courierAccept(req.params.id, req.user!.id);
  res.json({ ok: true });
}));

// Курьер подтвердил оплату картой
r.post('/:id/confirm-payment', requireRole('courier'), h(async (req, res) => {
  await confirmCardPayment(req.params.id, req.user!.id);
  res.json({ ok: true });
}));

// Курьер забрал / доставил
r.post('/:id/pickup', requireRole('courier'), h(async (req, res) => {
  await courierAdvance(req.params.id, req.user!.id, 'pickup');
  res.json({ ok: true });
}));
r.post('/:id/deliver', requireRole('courier'), h(async (req, res) => {
  await courierAdvance(req.params.id, req.user!.id, 'deliver');
  res.json({ ok: true });
}));

// Отмена
r.post('/:id/cancel', h(async (req, res) => {
  const { reason } = z.object({ reason: z.string().max(300).optional() }).parse(req.body ?? {});
  await cancelOrder(req.params.id, req.user!, cleanText(reason ?? 'Отменён', 300));
  res.json({ ok: true });
}));

// Отзыв после доставки
r.post(
  '/:id/review',
  requireRole('customer'),
  h(async (req, res) => {
    const b = z.object({
      storeRating: z.number().int().min(1).max(5),
      courierRating: z.number().int().min(1).max(5),
      comment: z.string().max(500).optional(),
    }).parse(req.body);
    const order = await prisma.order.findUnique({ where: { id: req.params.id }, include: { review: true } });
    if (!order) throw new AppError(404, 'Заказ не найден');
    if (order.customerId !== req.user!.id) throw new AppError(403, 'Это не ваш заказ');
    if (order.status !== 'delivered') throw new AppError(400, 'Оценить можно только доставленный заказ');
    if (order.review) throw new AppError(400, 'Отзыв уже оставлен');

    await prisma.$transaction(async (tx) => {
      await tx.review.create({
        data: {
          orderId: order.id,
          authorId: req.user!.id,
          targetId: order.courierId,
          storeRating: b.storeRating,
          courierRating: b.courierRating,
          comment: cleanText(b.comment ?? '', 500),
        },
      });
      // Пересчёт рейтинга магазина
      const agg = await tx.review.aggregate({
        where: { order: { storeId: order.storeId } },
        _avg: { storeRating: true },
      });
      const base = await tx.store.findUnique({ where: { id: order.storeId } });
      const avg = agg._avg.storeRating ?? 5;
      await tx.store.update({ where: { id: order.storeId }, data: { rating: Math.round(((avg + (base?.rating ?? 5) * 4) / 5) * 10) / 10 } });
      if (order.courierId) await notify(tx, order.courierId, `Новая оценка: ${b.courierRating}★`, b.comment || 'Спасибо за работу!', 'review', `/courier`);
    });
    await pushOrder(order.id);
    res.json({ ok: true });
  }),
);

// ─────────── Ручной заказ Кампании ───────────
r.post(
  '/manual',
  requireRole('company'),
  h(async (req, res) => {
    const b = z.object({
      storeId: z.string().min(1),
      items: z.array(z.object({ productId: z.string().optional(), name: z.string().min(1).max(100), price: z.number().int().min(0), qty: z.number().int().min(1).max(99) })).min(1, 'Добавьте товары').max(100),
      address: z.string().min(3, 'Укажите адрес').max(300),
      comment: z.string().max(500).optional(),
      paymentMethod: z.enum(['frp', 'cash', 'card']),
      currency: z.enum(['BYN', 'USD', 'RUB']).optional(),
      deliveryFee: z.number().int().min(0).max(100000).optional(),
    }).parse(req.body);
    const store = await prisma.store.findUnique({ where: { id: b.storeId } });
    if (!store) throw new AppError(404, 'Магазин не найден');
    if (store.companyId !== req.user!.id) throw new AppError(403, 'Это не ваш магазин');

    const items = b.items.map((i) => ({ productId: i.productId, name: cleanText(i.name, 100), price: i.price, qty: i.qty, image: '' }));
    const itemsTotal = items.reduce((s, i) => s + i.price * i.qty, 0);
    const deliveryFee = b.deliveryFee ?? store.deliveryFee;
    const total = itemsTotal + deliveryFee;

    const order = await prisma.$transaction(async (tx) => {
      if (b.paymentMethod === 'frp') {
        const wallet = await tx.wallet.findUnique({ where: { userId: req.user!.id } });
        if (!wallet || wallet.balance < total) throw new AppError(400, `Недостаточно средств на кошельке кампании (нужно ${total} FRP$)`);
        await walletOp(tx, { userId: req.user!.id, amount: -total, type: WalletTransactionType.order_payment, comment: `Оплата ручного заказа` });
      }
      const number = await nextOrderNumber(tx);
      const o = await tx.order.create({
        data: {
          number, storeId: store.id, customerId: null, createdById: req.user!.id, origin: 'manual',
          status: 'searching',
          address: cleanText(b.address, 300), comment: cleanText(b.comment ?? '', 500),
          paymentMethod: b.paymentMethod,
          currency: b.paymentMethod === 'card' ? (b.currency ?? 'BYN') : b.paymentMethod === 'frp' ? 'FRP' : 'BYN',
          itemsTotal, deliveryFee, total, items: { create: items },
          searchDeadline: new Date(Date.now() + Number(process.env.COURIER_SEARCH_TTL_MS || 600000)),
        },
      });
      await tx.orderStatusEvent.create({ data: { orderId: o.id, status: 'searching', byUserId: req.user!.id, note: 'Ручной заказ кампании' } });
      return o;
    });
    await pushOrder(order.id);
    res.status(201).json(order);
  }),
);

export default r;
