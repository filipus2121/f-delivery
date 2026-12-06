import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { AppError, auth, h, requireRole } from '../auth';

const r = Router();
r.use(auth);

// Каталог магазинов для заказчиков (и всех ролей)
r.get(
  '/',
  h(async (_req, res) => {
    const stores = await prisma.store.findMany({
      include: {
        company: { select: { id: true, name: true } },
        _count: { select: { products: { where: { available: true } } } },
        products: { where: { available: true }, take: 3, select: { name: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    res.json(
      stores.map((s) => ({
        id: s.id, name: s.name, description: s.description, logo: s.logo, cover: s.cover,
        category: s.category, open: s.open, openTime: s.openTime, closeTime: s.closeTime,
        rating: s.rating, deliveryMinutes: s.deliveryMinutes,
        deliveryFee: s.deliveryFee, deliveryFeeBase: s.deliveryFeeBase,
        companyName: s.company.name, productsCount: s._count.products,
        sampleProducts: s.products.map((p) => p.name),
      })),
    );
  }),
);

r.get(
  '/:id',
  h(async (req, res) => {
    const store = await prisma.store.findUnique({
      where: { id: req.params.id },
      include: {
        company: { select: { id: true, name: true } },
        products: { orderBy: [{ sort: 'asc' }, { name: 'asc' }] },
      },
    });
    if (!store) throw new AppError(404, 'Магазин не найден');
    res.json(store);
  }),
);

// ─────────── Управление магазинами (Кампания) ───────────

const storeSchema = z.object({
  name: z.string().min(1, 'Введите название').max(80),
  description: z.string().max(1000).optional(),
  logo: z.string().max(500).optional(),
  cover: z.string().max(500).optional(),
  category: z.string().max(50).optional(),
  open: z.boolean().optional(),
  openTime: z.string().max(10).optional(),
  closeTime: z.string().max(10).optional(),
  deliveryMinutes: z.number().int().min(5).max(240).optional(),
  deliveryFeeBase: z.number().int().min(0).max(100000).optional(),
  deliveryFee: z.number().int().min(0).max(100000).optional(),
});

r.get(
  '/company/mine',
  requireRole('company'),
  h(async (req, res) => {
    const stores = await prisma.store.findMany({
      where: { companyId: req.user!.id },
      include: { _count: { select: { products: true, orders: true } } },
      orderBy: { createdAt: 'asc' },
    });
    res.json(stores);
  }),
);

r.post(
  '/',
  requireRole('company'),
  h(async (req, res) => {
    const b = storeSchema.parse(req.body);
    const base = b.deliveryFeeBase ?? b.deliveryFee ?? 99;
    const store = await prisma.store.create({
      data: {
        companyId: req.user!.id,
        name: b.name, description: b.description ?? '', logo: b.logo ?? '🏪', cover: b.cover ?? '',
        category: b.category ?? 'Разное', open: b.open ?? true,
        openTime: b.openTime ?? '10:00', closeTime: b.closeTime ?? '22:00',
        deliveryMinutes: b.deliveryMinutes ?? 30,
        deliveryFeeBase: base, deliveryFee: b.deliveryFee ?? base,
      },
    });
    res.status(201).json(store);
  }),
);

r.patch(
  '/:id',
  requireRole('company'),
  h(async (req, res) => {
    const b = storeSchema.partial().parse(req.body);
    const store = await prisma.store.findUnique({ where: { id: req.params.id } });
    if (!store) throw new AppError(404, 'Магазин не найден');
    if (store.companyId !== req.user!.id) throw new AppError(403, 'Это не ваш магазин');
    const data: Record<string, unknown> = { ...b };
    if (b.deliveryFeeBase !== undefined && b.deliveryFee === undefined) {
      // если поменяли обычную цену — текущая следует за ней, сохраняя % отклонения
      const ratio = store.deliveryFeeBase > 0 ? store.deliveryFee / store.deliveryFeeBase : 1;
      data.deliveryFee = Math.max(0, Math.round(b.deliveryFeeBase * ratio));
    }
    const updated = await prisma.store.update({ where: { id: store.id }, data });
    res.json(updated);
  }),
);

// Быстрое изменение текущей стоимости доставки (± %) в реальном времени
r.post(
  '/:id/delivery-fee',
  requireRole('company'),
  h(async (req, res) => {
    const { percent } = z.object({ percent: z.number().int().min(-100).max(100) }).parse(req.body);
    const store = await prisma.store.findUnique({ where: { id: req.params.id } });
    if (!store) throw new AppError(404, 'Магазин не найден');
    if (store.companyId !== req.user!.id) throw new AppError(403, 'Это не ваш магазин');
    const fee = Math.max(0, Math.round(store.deliveryFeeBase * (1 + percent / 100)));
    const updated = await prisma.store.update({ where: { id: store.id }, data: { deliveryFee: fee } });
    res.json(updated);
  }),
);

// ─────────── Товары ───────────

const productSchema = z.object({
  name: z.string().min(1, 'Введите название товара').max(100),
  description: z.string().max(1000).optional(),
  price: z.number().int().min(1, 'Цена должна быть больше 0').max(10000000),
  image: z.string().max(500).optional(),
  category: z.string().max(50).optional(),
  available: z.boolean().optional(),
  sort: z.number().int().optional(),
});

async function ensureStoreOwned(storeId: string, companyId: string) {
  const store = await prisma.store.findUnique({ where: { id: storeId } });
  if (!store) throw new AppError(404, 'Магазин не найден');
  if (store.companyId !== companyId) throw new AppError(403, 'Это не ваш магазин');
  return store;
}

r.get(
  '/:id/products',
  requireRole('company'),
  h(async (req, res) => {
    await ensureStoreOwned(req.params.id, req.user!.id);
    const products = await prisma.product.findMany({ where: { storeId: req.params.id }, orderBy: [{ sort: 'asc' }, { name: 'asc' }] });
    res.json(products);
  }),
);

r.post(
  '/:id/products',
  requireRole('company'),
  h(async (req, res) => {
    await ensureStoreOwned(req.params.id, req.user!.id);
    const b = productSchema.parse(req.body);
    const product = await prisma.product.create({
      data: { storeId: req.params.id, name: b.name, description: b.description ?? '', price: b.price, image: b.image ?? '', category: b.category ?? 'Меню', available: b.available ?? true, sort: b.sort ?? 0 },
    });
    res.status(201).json(product);
  }),
);

r.patch(
  '/products/:productId',
  requireRole('company'),
  h(async (req, res) => {
    const b = productSchema.partial().parse(req.body);
    const product = await prisma.product.findUnique({ where: { id: req.params.productId }, include: { store: true } });
    if (!product) throw new AppError(404, 'Товар не найден');
    if (product.store.companyId !== req.user!.id) throw new AppError(403, 'Это не ваш товар');
    const updated = await prisma.product.update({ where: { id: product.id }, data: b });
    res.json(updated);
  }),
);

r.delete(
  '/products/:productId',
  requireRole('company'),
  h(async (req, res) => {
    const product = await prisma.product.findUnique({ where: { id: req.params.productId }, include: { store: true } });
    if (!product) throw new AppError(404, 'Товар не найден');
    if (product.store.companyId !== req.user!.id) throw new AppError(403, 'Это не ваш товар');
    await prisma.product.delete({ where: { id: product.id } });
    res.json({ ok: true });
  }),
);

export default r;
