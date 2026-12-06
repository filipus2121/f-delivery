import React, { useMemo, useState } from 'react';
import { ReceiptText, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApi, useBus } from '../../context';
import { OrderCard, EmptyState, Spinner } from '../../components/ui';

import type { Order } from '../../types';

const TABS = [
  { id: 'active', label: 'Активные' },
  { id: 'delivered', label: 'Доставленные' },
  { id: 'cancelled', label: 'Отменённые' },
] as const;

export default function Orders() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('active');
  const { data: orders, loading, reload } = useApi<Order[]>('/orders');
  const [bump, setBump] = useState(0);
  useBus('order:update', () => reload());
  useBus('feed:update', () => setBump((b) => b + 1));

  const filtered = useMemo(() => {
    if (!orders) return [];
    if (tab === 'active') return orders.filter((o) => !['delivered', 'cancelled'].includes(o.status));
    if (tab === 'delivered') return orders.filter((o) => o.status === 'delivered');
    return orders.filter((o) => o.status === 'cancelled');
  }, [orders, tab, bump]);

  return (
    <div>
      <header className="sticky top-0 z-30 bg-[#F5F5F7]/95 px-4 pb-2 pt-4 backdrop-blur">
        <h1 className="text-[24px] font-extrabold">Заказы</h1>
        <div className="mt-2.5 flex gap-2">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`chip ${tab === t.id ? 'chip-active' : 'chip-idle'}`}>
              {t.label}
            </button>
          ))}
        </div>
      </header>
      <div className="px-4 pt-2">
        {loading ? (
          <Spinner />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ReceiptText size={26} />}
            title={tab === 'active' ? 'Активных заказов нет' : 'Здесь пока пусто'}
            text={tab === 'active' ? 'Сделайте первый заказ — это займёт пару минут.' : undefined}
            action={tab === 'active' ? <Link to="/" className="btn-primary">К магазинам</Link> : undefined}
          />
        ) : (
          <div className="space-y-2.5 pb-6">
            {filtered.map((o) => (
              <OrderCard key={o.id} order={o} href={`/orders/${o.id}`} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
