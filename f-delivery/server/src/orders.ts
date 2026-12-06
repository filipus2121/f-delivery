import { prisma } from './db';
import { AppError } from './auth';
import { emitAll, emitUser } from './socket';
import { notify, walletOp } from './finance';
import { WalletTransactionType } from './moneyTypes';

export const ORDER_STATUS = {
  created: 'Создан',
  accepted: 'Принят магазином',
  preparing: 'Готовится',
  ready: 'Готов к выдаче',
  searching: 'Ищет курьера',
  courier_accepted: 'Курьер принял',
  awaiting_payment: 'Ожидает подтверждения оплаты',
  delivering: 'Курьер в пути',
  delivered: 'Доставлен',
  cancelled: 'Отменён',
} as const;

export type OrderStatus = keyof typeof ORDER_STATUS;

const ACTIVE_STATUSES: OrderStatus[] = ['created', 'accepted', 'preparing', 'ready', 'searching', 'courier_accepted', 'awaiting_payment', 'delivering'];

export const orderInclude = {
  store: {
    select: {
      id: true, name: true, logo: true, cover: true, category: true, deliveryFee: true,
      deliveryFeeBase: true, company: { select: { id: true, name: true } },
    },
  },
  items: true,
  customer: { select: { id: true, name: true, phone: true } },
  courier: { select: { id: true, name: true, cardDetails: true, phone: true } },
  events: { orderBy: { createdAt: 'asc' as const }, include: { byUser: { select: { name: true, role: true } } } },
  review: true,
} as const;

export type FullOrder = Awaited<ReturnType<typeof getOrderFull>>;

export async function getOrderFull(id: string) {
  return prisma.order.findUnique({ where: { id }, include: orderInclude });
}

/** Сериализация заказа под конкретного зрителя (скрываем реквизиты карты до принятия курьером) */
export function serializeOrder(order: NonNullable<FullOrder>, viewerRole: string, viewerId: string) {
  const showCard =
    viewerRole === 'admin' ||
    viewerRole === 'company' ||
    (viewerRole === 'courier' && order.courierId === viewerId) ||
    (viewerRole === 'customer' && !!order.courier && ['courier_accepted', 'awaiting_payment', 'delivering', 'delivered'].includes(order.status));
  const courier = order.courier
    ? {
        id: order.courier.id,
        name: order.courier.name,
        phone: order.courier.phone,
        cardDetails: showCard ? parseCard(order.courier.cardDetails) : null,
      }
    : null;
  return {
    ...order,
    statusLabel: ORDER_STATUS[order.status as OrderStatus] ?? order.status,
    courier,
    events: order.events.map((e) => ({
      id: e.id,
      status: e.status,
      statusLabel: ORDER_STATUS[e.status as OrderStatus] ?? e.status,
      note: e.note,
      by: e.byUser?.name ?? 'Система',
      byRole: e.byUser?.role ?? 'system',
      createdAt: e.createdAt,
    })),
    showCard,
  };
}

export function parseCard(raw: string | null): Record<string, string> | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return null;
  }
}

/** Рассылка обновления заказа всем причастным + сигнал в ленты курьеров */
export async function pushOrder(orderId: string) {
  const order = await getOrderFull(orderId);
  if (!order) return;
  emitUser(order.customerId ?? '', 'order:update', { orderId });
  if (order.courierId) emitUser(order.courierId, 'order:update', { orderId });
  emitUser(order.store.company.id, 'order:update', { orderId });
  emitAll('feed:update', { orderId, status: order.status });
  return order;
}

export async function addEvent(tx: { orderStatusEvent: { create: (a: { data: Record<string, unknown> }) => Promise<unknown> } }, orderId: string, status: string, byUserId: string | null, note?: string) {
  await tx.orderStatusEvent.create({ data: { orderId, status, byUserId, note } });
}

export function courierShare(total: number): number {
  return Math.floor((total * 40) / 100);
}

/** Отмена заказа с возвратом средств. Возвращает обновлённый заказ. */
export async function cancelOrder(orderId: string, byUser: { id: string; role: string }, reason: string) {
  const cancelled = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError(404, 'Заказ не найден');
    if (order.status === 'delivered') throw new AppError(400, 'Доставленный заказ нельзя отменить');
    if (order.status === 'cancelled') throw new AppError(400, 'Заказ уже отменён');

    if (byUser.role === 'customer') {
      if (order.customerId !== byUser.id) throw new AppError(403, 'Это не ваш заказ');
      if (['courier_accepted', 'awaiting_payment', 'delivering'].includes(order.status))
        throw new AppError(400, 'Курьер уже принял заказ — отмена недоступна');
    } else if (byUser.role === 'company') {
      const store = await tx.store.findUnique({ where: { id: order.storeId } });
      if (store?.companyId !== byUser.id) throw new AppError(403, 'Это не заказ вашего магазина');
    }

    await tx.order.update({
      where: { id: orderId },
      data: { status: 'cancelled', cancelReason: reason, searchDeadline: null },
    });
    await tx.orderStatusEvent.create({
      data: { orderId, status: 'cancelled', byUserId: byUser.id, note: reason },
    });

    // Возврат на кошелёк заказчика, если заказ был оплачен FRP$
    if (order.paymentMethod === 'frp' && order.customerId) {
      await walletOp(tx, {
        userId: order.customerId,
        amount: order.total,
        type: WalletTransactionType.order_refund,
        comment: `Возврат по заказу №${order.number} (отмена)`,
        orderId: order.id,
      });
    }
    if (order.customerId) {
      await notify(
        tx,
        order.customerId,
        `Заказ №${order.number} отменён`,
        order.paymentMethod === 'frp' ? 'Деньги возвращены на кошелёк FRP$' : reason,
        'order',
        `/orders/${order.id}`,
      );
    }
    const store = await tx.store.findUnique({ where: { id: order.storeId } });
    if (store && store.companyId !== byUser.id) {
      await notify(tx, store.companyId, `Заказ №${order.number} отменён`, reason, 'order', `/company/orders`);
    }
    if (order.courierId && order.courierId !== byUser.id) {
      await notify(tx, order.courierId, `Заказ №${order.number} отменён`, reason, 'order', `/courier/orders`);
    }
    return order;
  });
  await pushOrder(orderId);
  return cancelled;
}

/** Переходы статусов со стороны магазина */
export async function storeAdvance(orderId: string, byUser: { id: string; role: string }, action: 'accept' | 'prepare' | 'ready') {
  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError(404, 'Заказ не найден');
    if (byUser.role === 'company') {
      const store = await tx.store.findUnique({ where: { id: order.storeId } });
      if (store?.companyId !== byUser.id) throw new AppError(403, 'Это не заказ вашего магазина');
    }
    const flow: Record<string, [string, string]> = {
      accept: ['created', 'accepted'],
      prepare: ['accepted', 'preparing'],
      ready: ['preparing', 'ready'],
    };
    const [from, to] = flow[action];
    if (order.status !== from) throw new AppError(400, `Действие «${action}» недоступно из статуса «${ORDER_STATUS[order.status as OrderStatus]}»`);

    const searchDeadline = to === 'searching' ? new Date(Date.now() + Number(process.env.COURIER_SEARCH_TTL_MS || 600000)) : order.searchDeadline;
    await tx.order.update({ where: { id: orderId }, data: { status: to, ...(to === 'ready' ? {} : {}), searchDeadline: to === 'ready' ? searchDeadline : order.searchDeadline } });
    await tx.orderStatusEvent.create({ data: { orderId, status: to, byUserId: byUser.id } });

    if (order.customerId) {
      const titleMap: Record<string, string> = {
        accepted: `Заказ №${order.number} принят магазином`,
        preparing: `Заказ №${order.number} готовится`,
        ready: `Заказ №${order.number} готов к выдаче`,
      };
      await notify(tx, order.customerId, titleMap[to], order.storeId ? '' : '', 'order', `/orders/${order.id}`);
    }
    return order;
  });
  // «Готов к выдаче» = ищем курьера
  const order = await prisma.order.findUnique({ where: { id: updated.id } });
  if (order && order.status === 'ready') {
    await prisma.$transaction(async (tx) => {
      await tx.order.update({ where: { id: order.id }, data: { status: 'searching' } });
      await tx.orderStatusEvent.create({ data: { orderId: order.id, status: 'searching', byUserId: null } });
      if (order.customerId) {
        await notify(tx, order.customerId, `Ищем курьера для заказа №${order.number}`, '', 'order', `/orders/${order.id}`);
      }
    });
  }
  await pushOrder(orderId);
  return getOrderFull(orderId);
}

/** Принятие заказа курьером */
export async function courierAccept(orderId: string, courierId: string) {
  const result = await prisma.$transaction(async (tx) => {
    const courier = await tx.user.findUnique({ where: { id: courierId } });
    if (!courier || courier.role !== 'courier') throw new AppError(403, 'Только курьер может принять заказ');
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError(404, 'Заказ не найден');
    if (order.status !== 'searching') throw new AppError(400, 'Заказ уже не доступен');
    if (order.courierId) throw new AppError(400, 'У заказа уже есть курьер');
    if (order.paymentMethod === 'card') {
      const card = parseCard(courier.cardDetails);
      if (!card || !Object.values(card).some((v) => v && v.trim())) {
        throw new AppError(400, 'Сначала укажите реквизиты карты в профиле — без них нельзя брать заказы с оплатой картой');
      }
    }
    const isCard = order.paymentMethod === 'card';
    const newStatus = isCard ? 'awaiting_payment' : 'courier_accepted';
    await tx.order.update({ where: { id: orderId }, data: { courierId, status: newStatus, searchDeadline: null, paymentConfirmed: !isCard } });
    await tx.orderStatusEvent.create({
      data: { orderId, status: 'courier_accepted', byUserId: courierId },
    });
    if (isCard) {
      await tx.orderStatusEvent.create({
        data: { orderId, status: 'awaiting_payment', byUserId: courierId, note: 'Ожидаем перевод на карту курьера' },
      });
    }
    if (order.customerId) {
      await notify(
        tx,
        order.customerId,
        `Курьер ${courier.name} принял заказ №${order.number}`,
        isCard ? 'Переведите оплату на карту курьера и ожидайте подтверждения' : 'Курьер скоро заберёт заказ в магазине',
        'order',
        `/orders/${order.id}`,
      );
    }
    return order;
  });
  await pushOrder(orderId);
  return result;
}

/** Курьер подтвердил получение оплаты картой → в пути */
export async function confirmCardPayment(orderId: string, courierId: string) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError(404, 'Заказ не найден');
    if (order.courierId !== courierId) throw new AppError(403, 'Это не ваш заказ');
    if (order.status !== 'awaiting_payment') throw new AppError(400, 'Заказ не ожидает подтверждения оплаты');
    await tx.order.update({ where: { id: orderId }, data: { status: 'delivering', paymentConfirmed: true } });
    await tx.orderStatusEvent.create({ data: { orderId, status: 'delivering', byUserId: courierId, note: 'Оплата картой подтверждена' } });
    if (order.customerId) {
      await notify(tx, order.customerId, `Оплата подтверждена, курьер в пути`, `Заказ №${order.number}`, 'order', `/orders/${order.id}`);
    }
  });
  await pushOrder(orderId);
}

/** Курьер: забрал в магазине → в пути; доставил → деньги/начисления */
export async function courierAdvance(orderId: string, courierId: string, action: 'pickup' | 'deliver') {
  const delivered = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError(404, 'Заказ не найден');
    if (order.courierId !== courierId) throw new AppError(403, 'Это не ваш заказ');

    if (action === 'pickup') {
      if (order.status !== 'courier_accepted') throw new AppError(400, 'Сначала подтвердите оплату или примите заказ');
      await tx.order.update({ where: { id: orderId }, data: { status: 'delivering' } });
      await tx.orderStatusEvent.create({ data: { orderId, status: 'delivering', byUserId: courierId, note: 'Курьер забрал заказ' } });
      if (order.customerId) await notify(tx, order.customerId, `Курьер в пути`, `Заказ №${order.number}`, 'order', `/orders/${order.id}`);
      return null;
    }

    if (order.status !== 'delivering') throw new AppError(400, 'Заказ не в пути');
    if (order.paymentMethod === 'card' && !order.paymentConfirmed) throw new AppError(400, 'Оплата картой не подтверждена');

    const store = await tx.store.findUnique({ where: { id: order.storeId } });
    const isFrp = order.paymentMethod === 'frp';
    const cShare = isFrp ? courierShare(order.total) : 0;
    const kShare = isFrp ? order.total - cShare : 0;
    await tx.order.update({
      where: { id: orderId },
      data: { status: 'delivered', deliveredAt: new Date(), courierEarning: cShare, companyEarning: kShare },
    });
    await tx.orderStatusEvent.create({ data: { orderId, status: 'delivered', byUserId: courierId } });

    if (isFrp) {
      if (cShare > 0) {
        await walletOp(tx, {
          userId: courierId, amount: cShare, type: WalletTransactionType.order_income,
          comment: `Заказ №${order.number}: 40% от ${order.total}`, orderId,
        });
      }
      if (store && kShare > 0) {
        await walletOp(tx, {
          userId: store.companyId, amount: kShare, type: WalletTransactionType.order_income,
          comment: `Заказ №${order.number}: 60% от ${order.total}`, orderId,
        });
      }
    }
    if (order.customerId) {
      await notify(tx, order.customerId, `Заказ №${order.number} доставлен!`, 'Оцените курьера и магазин', 'order', `/orders/${order.id}`);
    }
    if (store) {
      await notify(tx, store.companyId, `Заказ №${order.number} доставлен`, isFrp ? `Начислено ${kShare} FRP$` : `Оплата «${order.paymentMethod === 'cash' ? 'наличными' : 'картой'}» — без внутренних начислений`, 'money', `/company/wallet`);
    }
    return order;
  });
  await pushOrder(orderId);
  return delivered;
}

/** Фоновый воркер: автоотмена «не найден курьер» + автопилот демо-магазина */
export function startSweeper() {
  setInterval(async () => {
    try {
      const now = new Date();
      const overdue = await prisma.order.findMany({
        where: { status: 'searching', searchDeadline: { lt: now } },
        take: 20,
      });
      for (const o of overdue) {
        try {
          await cancelOrder(o.id, { id: 'system', role: 'admin' }, 'Курьер не найден за 10 минут — автоматическая отмена');
        } catch (e) {
          console.error('auto-cancel failed', e);
        }
      }

      // Автопилот демо-магазина: сам принимает оплаченные заказы до статуса «ищет курьера»
      if (process.env.DEMO_FAST_STATUS !== 'false') {
        const pilots = await prisma.store.findMany({ where: { autoPilot: true }, select: { id: true } });
        if (pilots.length) {
          const orders = await prisma.order.findMany({
            where: { storeId: { in: pilots.map((p) => p.id) }, status: { in: ['created', 'accepted', 'preparing'] } },
            orderBy: { createdAt: 'asc' },
            take: 10,
          });
          for (const o of orders) {
            const next = o.status === 'created' ? 'accepted' : o.status === 'accepted' ? 'preparing' : 'ready';
            await prisma.$transaction(async (tx) => {
              const cur = await tx.order.findUnique({ where: { id: o.id } });
              if (!cur || cur.status !== o.status) return;
              if (next === 'ready') {
                await tx.order.update({ where: { id: o.id }, data: { status: 'searching', searchDeadline: new Date(Date.now() + Number(process.env.COURIER_SEARCH_TTL_MS || 600000)) } });
                await tx.orderStatusEvent.create({ data: { orderId: o.id, status: 'searching', byUserId: null, note: 'Автопилот магазина' } });
              } else {
                await tx.order.update({ where: { id: o.id }, data: { status: next } });
                await tx.orderStatusEvent.create({ data: { orderId: o.id, status: next, byUserId: null, note: 'Автопилот магазина' } });
              }
              if (cur.customerId) {
                await notify(tx, cur.customerId, `Заказ №${cur.number}: ${ORDER_STATUS[(next === 'ready' ? 'searching' : next) as OrderStatus]}`, '', 'order', `/orders/${cur.id}`);
              }
            });
            await pushOrder(o.id);
          }
        }
      }
    } catch (e) {
      console.error('sweeper error', e);
    }
  }, 15000);
}

export { ACTIVE_STATUSES };
