import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { AppError, auth, cleanText, h } from '../auth';
import { courierShare } from '../orders';

const r = Router();
r.use(auth);

// ─────────── Уведомления ───────────
r.get(
  '/notifications',
  h(async (req, res) => {
    const list = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 60,
    });
    res.json(list);
  }),
);

r.post(
  '/notifications/read',
  h(async (req, res) => {
    const { ids } = z.object({ ids: z.array(z.string()).optional() }).parse(req.body ?? {});
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, ...(ids && ids.length ? { id: { in: ids } } : {}) },
      data: { read: true },
    });
    res.json({ ok: true });
  }),
);

// ─────────── Сохранённые адреса ───────────
r.get(
  '/addresses',
  h(async (req, res) => {
    const list = await prisma.savedAddress.findMany({ where: { userId: req.user!.id }, orderBy: { id: 'asc' } });
    res.json(list);
  }),
);

r.post(
  '/addresses',
  h(async (req, res) => {
    const b = z.object({ label: z.string().min(1).max(50), address: z.string().min(3).max(300) }).parse(req.body);
    const addr = await prisma.savedAddress.create({
      data: { userId: req.user!.id, label: cleanText(b.label, 50), address: cleanText(b.address, 300) },
    });
    res.status(201).json(addr);
  }),
);

r.delete(
  '/addresses/:id',
  h(async (req, res) => {
    const addr = await prisma.savedAddress.findUnique({ where: { id: req.params.id } });
    if (!addr || addr.userId !== req.user!.id) throw new AppError(404, 'Адрес не найден');
    await prisma.savedAddress.delete({ where: { id: addr.id } });
    res.json({ ok: true });
  }),
);

// ─────────── Статистика курьера ───────────
r.get(
  '/stats/courier',
  h(async (req, res) => {
    if (req.user!.role !== 'courier') throw new AppError(403, 'Только для курьеров');
    const startDay = new Date(); startDay.setHours(0, 0, 0, 0);
    const startWeek = new Date(); startWeek.setDate(startWeek.getDate() - 7);
    const delivered = await prisma.order.findMany({
      where: { courierId: req.user!.id, status: 'delivered' },
      select: { total: true, paymentMethod: true, courierEarning: true, deliveredAt: true },
    });
    const calc = (from?: Date) => {
      const rows = from ? delivered.filter((d) => d.deliveredAt && d.deliveredAt >= from) : delivered;
      const cash = rows.filter((x) => x.paymentMethod === 'cash').reduce((s, x) => s + x.total, 0);
      const card = rows.filter((x) => x.paymentMethod === 'card').reduce((s, x) => s + x.total, 0);
      const frp = rows.reduce((s, x) => s + x.courierEarning, 0);
      return { count: rows.length, cash, card, frp, earned: cash + card + frp };
    };
    res.json({ today: calc(startDay), week: calc(startWeek), all: calc() });
  }),
);

// ─────────── Статистика кампании ───────────
r.get(
  '/stats/company',
  h(async (req, res) => {
    if (req.user!.role !== 'company') throw new AppError(403, 'Только для кампаний');
    const orders = await prisma.order.findMany({
      where: { store: { companyId: req.user!.id } },
      select: { status: true, total: true, paymentMethod: true, companyEarning: true, createdAt: true, deliveredAt: true },
    });
    const delivered = orders.filter((o) => o.status === 'delivered');
    const startDay = new Date(); startDay.setHours(0, 0, 0, 0);
    const byStore = await prisma.order.groupBy({
      by: ['storeId'],
      where: { store: { companyId: req.user!.id }, status: 'delivered' },
      _sum: { total: true, companyEarning: true },
      _count: true,
    });
    const stores = await prisma.store.findMany({ where: { companyId: req.user!.id }, select: { id: true, name: true, logo: true } });
    res.json({
      ordersTotal: orders.length,
      deliveredTotal: delivered.length,
      revenueAll: delivered.reduce((s, o) => s + o.total, 0),
      revenueToday: delivered.filter((o) => o.deliveredAt && o.deliveredAt >= startDay).reduce((s, o) => s + o.total, 0),
      frpIncome: delivered.reduce((s, o) => s + o.companyEarning, 0),
      byStore: stores.map((s) => {
        const g = byStore.find((b) => b.storeId === s.id);
        return { ...s, orders: g?._count ?? 0, revenue: g?._sum.total ?? 0, frpIncome: g?._sum.companyEarning ?? 0 };
      }),
    });
  }),
);

// ─────────── Список курьеров для назначения (Кампания) ───────────
r.get(
  '/couriers',
  h(async (req, res) => {
    if (!['company', 'admin'].includes(req.user!.role)) throw new AppError(403, 'Нет доступа');
    const couriers = await prisma.user.findMany({
      where: { role: 'courier', blocked: false },
      select: { id: true, name: true, login: true },
    });
    res.json(couriers);
  }),
);

// ─────────── Превью расчёта 40/60 ───────────
r.get(
  '/split-preview',
  h(async (req, res) => {
    const total = Number(req.query.total);
    if (!Number.isFinite(total) || total < 0) throw new AppError(400, 'Некорректная сумма');
    res.json({ courier: courierShare(Math.round(total)), company: Math.round(total) - courierShare(Math.round(total)) });
  }),
);

export default r;
