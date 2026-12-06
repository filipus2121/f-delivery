import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { AppError, auth, h, requireRole } from '../auth';
import { notify, walletOp } from '../finance';
import { WalletTransactionType } from '../moneyTypes';
import { emitUser } from '../socket';

const r = Router();
r.use(auth);

async function ensureWallet(userId: string) {
  const w = await prisma.wallet.findUnique({ where: { userId } });
  if (w) return w;
  return prisma.wallet.create({ data: { userId } });
}

// Кошелёк + история операций
r.get(
  '/',
  h(async (req, res) => {
    const wallet = await ensureWallet(req.user!.id);
    const transactions = await prisma.walletTransaction.findMany({
      where: { walletId: wallet.id },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const [topups, withdraws] = await Promise.all([
      prisma.topupRequest.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.withdrawRequest.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    res.json({ balance: wallet.balance, transactions, topups, withdraws });
  }),
);

// Запрос на пополнение (Заказчик/Кампания)
r.post(
  '/topup',
  requireRole('customer', 'company'),
  h(async (req, res) => {
    const b = z.object({
      amount: z.number().int().min(1, 'Сумма должна быть целой и больше 0').max(10000000),
      discord: z.string().min(2, 'Укажите Discord-ник').max(60),
    }).parse(req.body);
    const reqRow = await prisma.topupRequest.create({
      data: { userId: req.user!.id, amount: b.amount, discord: b.discord.trim() },
    });
    const admins = await prisma.user.findMany({ where: { role: 'admin', blocked: false }, select: { id: true } });
    for (const a of admins) {
      await prisma.notification.create({
        data: { userId: a.id, title: 'Новый запрос на пополнение', body: `${req.user!.name}: ${b.amount} FRP$ (${b.discord})`, kind: 'money', link: '/admin/topups' },
      });
      emitUser(a.id, 'notification', { title: 'Новый запрос на пополнение' });
    }
    res.status(201).json(reqRow);
  }),
);

// Запрос на вывод (Курьер/Кампания) — сумма резервируется
r.post(
  '/withdraw',
  requireRole('courier', 'company'),
  h(async (req, res) => {
    const b = z.object({
      amount: z.number().int().min(1, 'Сумма должна быть целой и больше 0').max(10000000),
      discord: z.string().min(2, 'Укажите Discord-ник').max(60),
    }).parse(req.body);
    const reqRow = await prisma.$transaction(async (tx) => {
      await walletOp(tx, {
        userId: req.user!.id, amount: -b.amount, type: WalletTransactionType.withdraw,
        comment: 'Резерв под запрос на вывод',
      });
      return tx.withdrawRequest.create({ data: { userId: req.user!.id, amount: b.amount, discord: b.discord.trim() } });
    });
    const admins = await prisma.user.findMany({ where: { role: 'admin', blocked: false }, select: { id: true } });
    for (const a of admins) {
      await prisma.notification.create({
        data: { userId: a.id, title: 'Новый запрос на вывод', body: `${req.user!.name}: ${b.amount} FRP$ (${b.discord})`, kind: 'money', link: '/admin/withdraws' },
      });
      emitUser(a.id, 'notification', { title: 'Новый запрос на вывод' });
    }
    res.status(201).json(reqRow);
  }),
);

export default r;
