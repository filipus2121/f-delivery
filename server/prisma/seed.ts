import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const hash = (pw: string) => bcrypt.hash(pw, 10);

async function main() {
  const existingAdmin = await prisma.user.findUnique({ where: { login: process.env.ADMIN_LOGIN || 'admin' } });
  if (existingAdmin) {
    console.log('ℹ️  База уже засеяна (админ существует). Пропускаю.');
    return;
  }
  console.log('🌱 Заполнение демо-данными...');

  const admin = await prisma.user.create({
    data: {
      login: (process.env.ADMIN_LOGIN || 'admin').toLowerCase(),
      passwordHash: await hash(process.env.ADMIN_PASSWORD || 'admin12345'),
      role: 'admin',
      name: 'Администратор',
      wallet: { create: { balance: 0 } },
    },
  });

  const customers = await Promise.all([
    prisma.user.create({ data: { login: 'ivan', passwordHash: await hash('ivan12345'), role: 'customer', name: 'Иван Едунов', discord: 'ivan#0001', wallet: { create: { balance: 2500 } } } }),
    prisma.user.create({ data: { login: 'masha', passwordHash: await hash('masha12345'), role: 'customer', name: 'Мария Доставкина', discord: 'masha#0002', wallet: { create: { balance: 1200 } } } }),
  ]);

  const couriers = await Promise.all([
    prisma.user.create({
      data: {
        login: 'petya', passwordHash: await hash('petya12345'), role: 'courier', name: 'Пётр Курьеров', phone: '+375 29 111-22-33',
        discord: 'petya#0003',
        cardDetails: JSON.stringify({ BYN: 'BY12 ALFA 3012 3456 7890 0000', USD: 'US44 ALFA 3012 3456 7890 0001', RUB: 'RU55 ALFA 3012 3456 7890 0002' }),
        wallet: { create: { balance: 350 } },
      },
    }),
    prisma.user.create({
      data: {
        login: 'olga', passwordHash: await hash('olga12345'), role: 'courier', name: 'Ольга Быстрая', phone: '+375 33 444-55-66',
        discord: 'olga#0004', wallet: { create: { balance: 180 } },
      },
    }),
  ]);

  const companies = await Promise.all([
    prisma.user.create({ data: { login: 'burger', passwordHash: await hash('burger12345'), role: 'company', name: 'Кампания «Бургерная»', discord: 'burger#0005', wallet: { create: { balance: 5400 } } } }),
    prisma.user.create({ data: { login: 'nexus', passwordHash: await hash('nexus12345'), role: 'company', name: 'Кампания «Nexus Market»', discord: 'nexus#0006', wallet: { create: { balance: 8600 } } } }),
  ]);

  // ─── Магазины ───
  const burgerStore = await prisma.store.create({
    data: {
      companyId: companies[0].id,
      name: 'Big Burger', logo: '🍔', cover: '', category: 'Бургеры', description: 'Сочные бургеры на гриле, картофель фри и молочные коктейли. Готовим за 15 минут.',
      open: true, openTime: '10:00', closeTime: '23:00', rating: 4.7, deliveryMinutes: 25,
      deliveryFeeBase: 99, deliveryFee: 99, autoPilot: true,
    },
  });
  const coffeeStore = await prisma.store.create({
    data: {
      companyId: companies[1].id,
      name: 'Кофейня «Утро»', logo: '☕', category: 'Кофе', description: 'Свежеобжаренный кофе, круассаны и десерты. Каждый день с 8 утра.',
      open: true, openTime: '08:00', closeTime: '21:00', rating: 4.9, deliveryMinutes: 20,
      deliveryFeeBase: 79, deliveryFee: 79,
    },
  });
  const shopStore = await prisma.store.create({
    data: {
      companyId: companies[1].id,
      name: 'Nexus Market', logo: '🛒', category: 'Продукты', description: 'Продукты и напитки с доставкой за 30 минут. Всё, что нужно дома.',
      open: true, openTime: '09:00', closeTime: '22:00', rating: 4.5, deliveryMinutes: 35,
      deliveryFeeBase: 129, deliveryFee: 129,
    },
  });

  // ─── Товары ───
  type P = { storeId: string; name: string; price: number; category: string; description?: string; image?: string; available?: boolean };
  const products: P[] = [
    // Big Burger — 8
    { storeId: burgerStore.id, name: 'Классик Чизбургер', price: 12, category: 'Бургеры', description: 'Говядина 150г, чеддер, соленые огурцы, соус F.', image: '🍔' },
    { storeId: burgerStore.id, name: 'Дабл Биф', price: 19, category: 'Бургеры', description: 'Две котлеты, двойной сыр, бекон.', image: '🍔' },
    { storeId: burgerStore.id, name: 'Чикен Бургер', price: 11, category: 'Бургеры', description: 'Куриное филе в хрустящей панировке.', image: '🐔' },
    { storeId: burgerStore.id, name: 'Картофель фри', price: 5, category: 'Закуски', description: 'Хрустящий, с морской солью.', image: '🍟' },
    { storeId: burgerStore.id, name: 'Наггетсы 6 шт', price: 7, category: 'Закуски', description: 'С соусом на выбор.', image: '🍗' },
    { storeId: burgerStore.id, name: 'Кола 0.5', price: 3, category: 'Напитки', image: '🥤' },
    { storeId: burgerStore.id, name: 'Молочный коктейль', price: 6, category: 'Напитки', description: 'Ваниль / шоколад / клубника.', image: '🥛' },
    { storeId: burgerStore.id, name: 'Соус фирменный', price: 2, category: 'Закуски', image: '🥫' },
    // Кофейня «Утро» — 8
    { storeId: coffeeStore.id, name: 'Капучино', price: 4, category: 'Кофе', description: 'Двойной эспрессо и молочная пенка.', image: '☕' },
    { storeId: coffeeStore.id, name: 'Латте', price: 5, category: 'Кофе', image: '☕' },
    { storeId: coffeeStore.id, name: 'Раф ванильный', price: 6, category: 'Кофе', image: '🧋' },
    { storeId: coffeeStore.id, name: 'Круассан', price: 4, category: 'Выпечка', description: 'Слоёный, с маслом.', image: '🥐' },
    { storeId: coffeeStore.id, name: 'Синнабон', price: 5, category: 'Выпечка', image: '🍥' },
    { storeId: coffeeStore.id, name: 'Чизкейк Нью-Йорк', price: 7, category: 'Десерты', image: '🍰' },
    { storeId: coffeeStore.id, name: 'Матча латте', price: 6, category: 'Кофе', image: '🍵' },
    { storeId: coffeeStore.id, name: 'Какао', price: 4, category: 'Напитки', image: '🍫' },
    // Nexus Market — 8
    { storeId: shopStore.id, name: 'Молоко 3.2% 1л', price: 3, category: 'Молочное', image: '🥛' },
    { storeId: shopStore.id, name: 'Хлеб бородинский', price: 2, category: 'Хлеб', image: '🍞' },
    { storeId: shopStore.id, name: 'Яйца С1 10 шт', price: 4, category: 'Молочное', image: '🥚' },
    { storeId: shopStore.id, name: 'Сыр Гауда 200г', price: 6, category: 'Молочное', image: '🧀' },
    { storeId: shopStore.id, name: 'Вода 1.5л', price: 2, category: 'Напитки', image: '💧' },
    { storeId: shopStore.id, name: 'Шоколад молочный', price: 3, category: 'Сладкое', image: '🍫' },
    { storeId: shopStore.id, name: 'Чипсы со сметаной', price: 4, category: 'Снеки', image: '🥔' },
    { storeId: shopStore.id, name: 'Кофе растворимый', price: 8, category: 'Напитки', image: '☕' },
  ];
  for (const [i, p] of products.entries()) {
    await prisma.product.create({ data: { ...p, image: p.image ?? '🍽️', description: p.description ?? '', available: p.available ?? true, sort: i } });
  }

  // ─── Соц. доказательство: завершённый заказ №1 с отзывом ───
  const p1 = await prisma.product.findFirst({ where: { storeId: burgerStore.id, name: 'Классик Чизбургер' } });
  const p2 = await prisma.product.findFirst({ where: { storeId: burgerStore.id, name: 'Картофель фри' } });
  if (p1 && p2) {
    const o = await prisma.order.create({
      data: {
        number: 1001, storeId: burgerStore.id, customerId: customers[0].id, createdById: customers[0].id,
        courierId: couriers[0].id, status: 'delivered', address: 'RP-квартал 4, дом 2, кв. 15, ул. Пальмовая',
        paymentMethod: 'frp', currency: 'FRP', itemsTotal: 22, deliveryFee: 9, total: 31,
        courierEarning: 12, companyEarning: 19, deliveredAt: new Date(Date.now() - 86400000),
        items: { create: [
          { productId: p1.id, name: p1.name, price: p1.price, qty: 1, image: p1.image },
          { productId: p2.id, name: p2.name, price: p2.price, qty: 2, image: p2.image },
        ] },
        events: { create: [
          { status: 'created', byUserId: customers[0].id, createdAt: new Date(Date.now() - 90000000) },
          { status: 'accepted', byUserId: null, createdAt: new Date(Date.now() - 89900000) },
          { status: 'preparing', byUserId: null, createdAt: new Date(Date.now() - 89800000) },
          { status: 'searching', byUserId: null, createdAt: new Date(Date.now() - 89700000) },
          { status: 'courier_accepted', byUserId: couriers[0].id, createdAt: new Date(Date.now() - 89600000) },
          { status: 'delivering', byUserId: couriers[0].id, createdAt: new Date(Date.now() - 89500000) },
          { status: 'delivered', byUserId: couriers[0].id, createdAt: new Date(Date.now() - 86400000) },
        ] },
      },
    });
    await prisma.review.create({
      data: { orderId: o.id, authorId: customers[0].id, targetId: couriers[0].id, storeRating: 5, courierRating: 5, comment: 'Всё ещё горячее, курьер топ!' },
    });
  }

  // ─── Демо-запрос пополнения у первого заказчика ───
  await prisma.topupRequest.create({ data: { userId: customers[0].id, amount: 500, discord: 'ivan#0001' } });

  console.log('✅ Готово! Аккаунты:');
  console.log(`   Админ:      ${admin.login} / ${process.env.ADMIN_PASSWORD}`);
  console.log('   Заказчики:  ivan / ivan12345, masha / masha12345');
  console.log('   Курьеры:    petya / petya12345 (с картой), olga / olga12345');
  console.log('   Кампании:   burger / burger12345, nexus / nexus12345');
}

export async function seed() {
  await main();
}

// Запуск напрямую: tsx prisma/seed.ts
if (require.main === module) {
  seed()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(() => prisma.$disconnect());
}
