import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Wallet, X, LocateFixed, Sparkles } from 'lucide-react';
import { useApi, useAuth, useBus } from '../../context';
import { Logo, StoreCard, SkeletonCard, EmptyState, OrderCard, Notice } from '../../components/ui';
import { BellButton } from '../../components/nav';
import { api, emojiOf, money } from '../../lib';
import type { Order, Store, WalletTx } from '../../types';
import { X as XIcon } from 'lucide-react';

const CATEGORIES = [
  { id: 'all', label: 'Все', emoji: '✨' },
  { id: 'Бургеры', label: 'Бургеры', emoji: '🍔' },
  { id: 'Кофе', label: 'Кофе', emoji: '☕' },
  { id: 'Продукты', label: 'Продукты', emoji: '🛒' },
  { id: 'Пицца', label: 'Пицца', emoji: '🍕' },
  { id: 'Суши', label: 'Суши', emoji: '🍣' },
  { id: 'Десерты', label: 'Десерты', emoji: '🍰' },
];

export default function Home() {
  const { user } = useAuth();
  const nav = useNavigate();
  const { data: stores, loading } = useApi<Store[]>('/stores');
  const { data: orders } = useApi<Order[]>('/orders');
  const { data: wallet } = useApi<{ balance: number }>('/wallet');
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('all');

  useBus('order:update', () => {}); // просто перерисовываем при событиях

  const activeOrder = orders?.find((o) => !['delivered', 'cancelled'].includes(o.status));

  const filtered = useMemo(() => {
    if (!stores) return [];
    return stores.filter((s) => {
      const okCat = cat === 'all' || s.category === cat;
      const okQuery = !query || `${s.name} ${s.category} ${s.description} ${(s.sampleProducts ?? []).join(' ')}`.toLowerCase().includes(query.toLowerCase());
      return okCat && okQuery;
    });
  }, [stores, cat, query]);

  const categoriesWithData = useMemo(() => {
    const set = new Set((stores ?? []).map((s) => s.category));
    return CATEGORIES.filter((c) => c.id === 'all' || set.has(c.id));
  }, [stores]);

  return (
    <div>
      {/* Шапка */}
      <header className="sticky top-0 z-30 bg-[#F5F5F7]/95 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 pb-2 pt-3">
          <Logo size={34} />
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => nav('/wallet')} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-[13px] font-bold shadow-card active:scale-95 transition">
              <Wallet size={15} className="text-brand-500" />
              {wallet ? money(wallet.balance) : '—'}
            </button>
            <BellButton />
          </div>
        </div>
        <div className="px-4 pb-1">
          <div className="flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 shadow-card">
            <Search size={17} className="text-ink-300" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Найти ресторан или товар"
              className="w-full bg-transparent text-[14.5px] placeholder:text-ink-300"
            />
            {query && (
              <button onClick={() => setQuery('')} className="rounded-full p-0.5 text-ink-300">
                <XIcon size={15} />
              </button>
            )}
          </div>
        </div>
        {/* Категории */}
        <div className="flex gap-2 overflow-x-auto px-4 py-2.5">
          {categoriesWithData.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={`chip !px-3 !py-1.5 text-[13px] ${cat === c.id ? 'chip-active' : 'chip-idle'}`}
            >
              <span>{c.emoji}</span> {c.label}
            </button>
          ))}
        </div>
      </header>

      <main className="space-y-5 px-4 pb-6 pt-2">
        {/* Активный заказ */}
        {activeOrder && (
          <Link to={`/orders/${activeOrder.id}`} className="block animate-pop rounded-2xl bg-ink-900 p-4 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-medium uppercase tracking-wide text-white/60">Активный заказ №{activeOrder.number}</p>
              <span className="rounded-full bg-brand-500 px-2.5 py-0.5 text-[11px] font-bold">Подробнее</span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-xl">{emojiOf(activeOrder.store.logo)}</span>
              <p className="text-[15.5px] font-bold">{activeOrder.store.name}</p>
            </div>
          </Link>
        )}

        {/* Промо-баннер */}
        <div>
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-500 to-[#FF8A3D] p-5 text-white shadow-float">
            <Sparkles size={84} className="absolute -right-3 -top-3 text-white/15" />
            <p className="text-[11px] font-bold uppercase tracking-widest text-white/75">F.Доставка</p>
            <h2 className="mt-1 max-w-[250px] text-[20px] font-extrabold leading-tight">Горячая еда и всё нужное — за 30 минут</h2>
            <p className="mt-1 text-[12.5px] text-white/85">Оплата FRP$, наличными или на карту</p>
            <div className="mt-3 flex gap-2">
              <button onClick={() => setCat('all')} className="rounded-lg bg-white/20 px-3 py-1.5 text-[12px] font-bold backdrop-blur">
                Смотреть всё
              </button>
            </div>
          </div>
        </div>

        {/* Магазины */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[17px] font-bold">{query ? 'Результаты поиска' : cat === 'all' ? 'Магазины рядом' : CATEGORIES.find((c) => c.id === cat)?.label}</h3>
            <span className="text-[12.5px] text-ink-500">{filtered.length}</span>
          </div>
          {loading ? (
            <div className="grid gap-3">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<Search size={26} />}
              title="Ничего не нашли"
              text={query ? `По запросу «${query}» магазинов нет. Попробуйте изменить запрос.` : 'В этой категории пока магазинов нет.'}
              action={<button onClick={() => { setQuery(''); setCat('all'); }} className="btn-secondary btn-sm">Сбросить фильтры</button>}
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filtered.map((s) => (
                <StoreCard key={s.id} store={s} />
              ))}
            </div>
          )}
        </div>

        {/* Последние заказы */}
        {!!orders?.length && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[17px] font-bold">Ваши заказы</h3>
              <Link to="/orders" className="text-[13px] font-semibold text-brand-500">
                Все
              </Link>
            </div>
            <div className="space-y-2">
              {orders.slice(0, 2).map((o) => (
                <OrderCard key={o.id} order={o} href={`/orders/${o.id}`} />
              ))}
            </div>
          </div>
        )}

        <Notice
          tone="gray"
          icon={<LocateFixed size={16} className="text-brand-500" />}
          title="Адрес доставки — в свободной форме"
          text="Укажите RP-адрес при оформлении: район, дом и любые ориентиры. Курьер найдёт вас."
        />
      </main>
    </div>
  );
}
