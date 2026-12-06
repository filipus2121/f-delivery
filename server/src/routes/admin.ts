import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db';
import { AppError, auth, cleanText, h, requireRole } from '../auth';
import { notify, walletOp } from '../finance';
import { WalletTransactionType, WithdrawRequestStatus, TopupRequestStatus } from '../moneyTypes';
import { publicUser } from './auth';
import { emitUser } from '../socket';
import { getOrderFull, serializeOrder, pushOrder } from '../orders';

const r = Router();
r.use(auth, requireRole('admin'));

// ─────────── Пользователи ───────────
r.get(
  '/users',
  h(async (_req, res) => {
    const users = await prisma.user.findMany({
      include: { wallet: { select: { balance: true } } },
      orderBy: { createdAt: 'asc' },
    });
    res.json(users.map((u) => ({ ...publicUser(u), balance: u.wallet?.balance ?? 0 })));
  }),
);

const userCreateSchema = z.object({
  login: z.string().min(3, 'Логин минимум 3 символа').max(32).regex(/^[a-zA-Z0-9_.-]+$/, 'Логин: латиница, цифры, _ . -'),
  password: z.string().min(8, 'Пароль минимум 8 символов').max(128),
  role: z.enum(['customer', 'courier', 'company']),
  name: z.string().min(1, 'Введите имя').max(80),
  phone: z.string().max(30).optional(),
  discord: z.string().max(60).optional(),
});

r.post(
  '/users',
  h(async (req, res) => {
    const b = userCreateSchema.parse(req.body);
    const exists = await prisma.user.findUnique({ where: { login: b.login.toLowerCase() } });
    if (exists) throw new AppError(400, 'Логин уже занят');
    const user = await prisma.user.create({
      data: {
        login: b.login.toLowerCase(),
        passwordHash: await bcrypt.hash(b.password, 10),
        role: b.role,
        name: cleanText(b.name, 80),
        phone: cleanText(b.phone ?? '', 30) || null,
        discord: cleanText(b.discord ?? '', 60) || null,
        wallet: { create: {} },
      },
    });
    res.status(201).json({ ...publicUser(user), balance: 0 });
  }),
);

r.patch(
  '/users/:id',
  h(async (req, res) => {
    const b = z.object({
      name: z.string().min(1).max(80).optional(),
      phone: z.string().max(30).optional(),
      discord: z.string().max(60).optional(),
      role: z.enum(['customer', 'courier', 'company', 'admin']).optional(),
      blocked: z.boolean().optional(),
    }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) throw new AppError(404, 'Пользователь не найден');
    if (user.id === req.user!.id && b.blocked) throw new AppError(400, 'Нельзя заблокировать самого себя');
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { ...b, ...(b.name ? { name: cleanText(b.name, 80) } : {}) },
    });
    res.json(publicUser(updated));
  }),
);

r.post(
  '/users/:id/reset-password',
  h(async (req, res) => {
    const { password } = z.object({ password: z.string().min(8, 'Пароль минимум 8 символов').max(128) }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) throw new AppError(404, 'Пользователь не найден');
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password, 10) } });
    await notify(prisma as never, user.id, 'Пароль изменён администратором', 'Войдите с новым паролем', 'info');
    res.json({ ok: true });
  }),
);

r.delete(
  '/users/:id',
  h(async (req, res) => {
    if (req.params.id === req.user!.id) throw new AppError(400, 'Нельзя удалить самого себя');
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) throw new AppError(404, 'Пользователь не найден');
    const hasActive = await prisma.order.count({
      where: {
        OR: [{ courierId: user.id, status: { in: ['courier_accepted', 'awaiting_payment', 'delivering'] } }],
      },
    });
    if (hasActive) throw new AppError(400, 'У курьера есть активные заказы — сначала завершите их');
    await prisma.user.delete({ where: { id: user.id } });
    res.json({ ok: true });
  }),
);

// ─────────── Запросы на пополнение ───────────
r.get(
  '/topups',
  h(async (_req, res) => {
    const list = await prisma.topupRequest.findMany({
      include: { user: { select: { id: true, name: true, login: true, role: true, discord: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(list);
  }),
);

r.post(
  '/topups/:id/approve',
  h(async (req, res) => {
    const row = await prisma.topupRequest.findUnique({ where: { id: req.params.id }, include: { user: true } });
    if (!row) throw new AppError(404, 'Запрос не найден');
    if (row.status !== 'pending') throw new AppError(400, 'Запрос уже обработан');
    await prisma.$transaction(async (tx) => {
      await tx.topupRequest.update({
        where: { id: row.id },
        data: { status: TopupRequestStatus.approved, processedById: req.user!.id, processedAt: new Date() },
      });
      await walletOp(tx, {
        userId: row.userId, amount: row.amount, type: WalletTransactionType.topup,
        comment: `Пополнение подтверждено (Discord: ${row.discord})`, adminId: req.user!.id,
      });
      await notify(tx, row.userId, `Кошелёк пополнен на ${row.amount} FRP$`, 'Платёж подтверждён администратором', 'money', `/${row.user.role === 'company' ? 'company' : 'wallet'}`);
    });
    emitUser(row.userId, 'wallet:update', {});
    res.json({ ok: true });
  }),
);

r.post(
  '/topups/:id/reject',
  h(async (req, res) => {
    const { reason } = z.object({ reason: z.string().min(1, 'Укажите причину').max(300) }).parse(req.body);
    const row = await prisma.topupRequest.findUnique({ where: { id: req.params.id } });
    if (!row) throw new AppError(404, 'Запрос не найден');
    if (row.status !== 'pending') throw new AppError(400, 'Запрос уже обработан');
    await prisma.$transaction(async (tx) => {
      await tx.topupRequest.update({
        where: { id: row.id },
        data: { status: TopupRequestStatus.rejected, reason: cleanText(reason, 300), processedById: req.user!.id, processedAt: new Date() },
      });
      await notify(tx, row.userId, 'Запрос на пополнение отклонён', reason, 'money', '/wallet');
    });
    res.json({ ok: true });
  }),
);

// ─────────── Запросы на вывод ───────────
r.get(
  '/withdraws',
  h(async (_req, res) => {
    const list = await prisma.withdrawRequest.findMany({
      include: { user: { select: { id: true, name: true, login: true, role: true, discord: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(list);
  }),
);

r.post(
  '/withdraws/:id/done',
  h(async (req, res) => {
    const row = await prisma.withdrawRequest.findUnique({ where: { id: req.params.id } });
    if (!row) throw new AppError(404, 'Запрос не найден');
    if (row.status !== 'pending') throw new AppError(400, 'Запрос уже обработан');
    await prisma.$transaction(async (tx) => {
      await tx.withdrawRequest.update({
        where: { id: row.id },
        data: { status: WithdrawRequestStatus.done, processedById: req.user!.id, processedAt: new Date() },
      });
      await tx.walletTransaction.create({
        data: {
          walletId: (await tx.wallet.findUnique({ where: { userId: row.userId } }))!.id,
          amount: 0,
          balanceAfter: (await tx.wallet.findUnique({ where: { userId: row.userId } }))!.balance,
          type: WalletTransactionType.withdraw,
          comment: `Вывод ${row.amount} FRP$ выполнен (UnbelievaBot)`,
          adminId: req.user!.id, userIdRef: row.userId,
        },
      });
      await notify(tx, row.userId, `Вывод ${row.amount} FRP$ выполнен`, 'Деньги начислены в Discord через UnbelievaBot', 'money', '/wallet');
    });
    emitUser(row.userId, 'wallet:update', {});
    res.json({ ok: true });
  }),
);

r.post(
  '/withdraws/:id/reject',
  h(async (req, res) => {
    const { reason } = z.object({ reason: z.string().min(1, 'Укажите причину').max(300) }).parse(req.body);
    const row = await prisma.withdrawRequest.findUnique({ where: { id: req.params.id } });
    if (!row) throw new AppError(404, 'Запрос не найден');
    if (row.status !== 'pending') throw new AppError(400, 'Запрос уже обработан');
    await prisma.$transaction(async (tx) => {
      await tx.withdrawRequest.update({
        where: { id: row.id },
        data: { status: WithdrawRequestStatus.rejected, reason: cleanText(reason, 300), processedById: req.user!.id, processedAt: new Date() },
      });
      // вернуть зарезервированные деньги
      await walletOp(tx, {
        userId: row.userId, amount: row.amount, type: WalletTransactionType.withdraw,
        comment: `Возврат резерва: запрос на вывод отклонён (${cleanText(reason, 300)})`, adminId: req.user!.id,
      });
      await notify(tx, row.userId, 'Запрос на вывод отклонён', `Средства возвращены на кошелёк. Причина: ${reason}`, 'money', '/wallet');
    });
    emitUser(row.userId, 'wallet:update', {});
    res.json({ ok: true });
  }),
);

// ─────────── Все заказы ───────────
r.get(
  '/orders',
  h(async (_req, res) => {
    const orders = await prisma.order.findMany({
      include: { store: { select: { name: true, logo: true } }, customer: { select: { name: true } }, courier: { select: { name: true } }, items: true },
      orderBy: { createdAt: 'desc' },
      take: 300,
    });
    res.json(orders);
  }),
);

r.get(
  '/orders/:id',
  h(async (req, res) => {
    const order = await getOrderFull(req.params.id);
    if (!order) throw new AppError(404, 'Заказ не найден');
    res.json(serializeOrder(order, 'admin', req.user!.id));
  }),
);

r.post(
  '/orders/:id/cancel',
  h(async (req, res) => {
    const { cancelOrder } = await import('../orders');
    const { reason } = z.object({ reason: z.string().min(1, 'Укажите причину').max(300) }).parse(req.body);
    await cancelOrder(req.params.id, req.user!, reason);
    res.json({ ok: true });
  }),
);

// ─────────── Магазины ───────────
r.get(
  '/stores',
  h(async (_req, res) => {
    const stores = await prisma.store.findMany({
      include: { company: { select: { name: true, login: true } }, _count: { select: { products: true, orders: true } } },
      orderBy: { createdAt: 'asc' },
    });
    res.json(stores);
  }),
);

// ─────────── Кошельки ───────────
r.get(
  '/wallets',
  h(async (_req, res) => {
    const wallets = await prisma.wallet.findMany({
      include: { user: { select: { id: true, name: true, login: true, role: true } } },
      orderBy: { balance: 'desc' },
    });
    res.json(wallets);
  }),
);

r.post(
  '/wallets/:userId/adjust',
  h(async (req, res) => {
    const b = z.object({
      amount: z.number().int().min(-100000000).max(100000000).refine((v) => v !== 0, 'Сумма не может быть 0'),
      comment: z.string().min(3, 'Комментарий обязателен').max(300),
    }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.params.userId } });
    if (!user) throw new AppError(404, 'Пользователь не найден');
    await prisma.$transaction(async (tx) => {
      await tx.wallet.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
      await walletOp(tx, {
        userId: user.id, amount: b.amount, type: WalletTransactionType.admin_adjust,
        comment: cleanText(b.comment, 300), adminId: req.user!.id,
      });
      await notify(tx, user.id, 'Корректировка баланса', `${b.amount > 0 ? '+' : ''}${b.amount} FRP$ — ${b.comment}`, 'money', '/wallet');
    });
    emitUser(user.id, 'wallet:update', {});
    res.json({ ok: true });
  }),
);

// ─────────── Аудит ───────────
r.get(
  '/transactions',
  h(async (req, res) => {
    const q = z.object({ userId: z.string().optional(), type: z.string().optional() }).parse(req.query);
    const transactions = await prisma.walletTransaction.findMany({
      where: { ...(q.type ? { type: q.type } : {}), ...(q.userId ? { wallet: { userId: q.userId } } : {}) },
      include: { wallet: { include: { user: { select: { name: true, login: true, role: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 300,
    });
    res.json(transactions);
  }),
);

// ─────────── Дашборд ───────────
r.get(
  '/dashboard',
  h(async (_req, res) => {
    const [users, orders, pendingTopups, pendingWithdraws, stores, revenue] = await Promise.all([
      prisma.user.count(),
      prisma.order.count(),
      prisma.topupRequest.count({ where: { status: 'pending' } }),
      prisma.withdrawRequest.count({ where: { status: 'pending' } }),
      prisma.store.count(),
      prisma.order.aggregate({ where: { status: 'delivered' }, _sum: { total: true } }),
    ]);
    res.json({ users, orders, pendingTopups, pendingWithdraws, stores, revenue: revenue._sum.total ?? 0 });
  }),
);

export default r;
