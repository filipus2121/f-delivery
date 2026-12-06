import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, MapPin, Bike, UserRound, Wallet } from 'lucide-react';
import { useApi, useBus } from '../../context';
import { Spinner, EmptyState, StatusTimeline } from '../../components/ui';
import { fmtDateTime, fmtTime, money, paymentLabel, emojiOf } from '../../lib';
import type { Order } from '../../types';

export default function AdminOrderDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data: order, loading, reload } = useApi<Order>(id ? `/admin/orders/${id}` : null);
  useBus('order:update', () => reload());

  if (loading) return <Spinner />;
  if (!order) return <EmptyState title="Заказ не найден" />;

  return (
    <div className="pb-8">
      <header className="sticky top-0 z-30 flex items-center gap-2 bg-[#F5F5F7]/95 px-3 py-3 backdrop-blur">
        <button onClick={() => nav(-1)} className="rounded-full p-2 hover:bg-white"><ChevronLeft size={22} /></button>
        <div>
          <h1 className="text-[18px] font-bold">Заказ №{order.number}</h1>
          <p className="text-[12px] text-ink-500">{fmtDateTime(order.createdAt)}</p>
        </div>
      </header>

      <div className="space-y-3 px-4">
        <StatusTimeline order={order} />

        <div className="card space-y-2 p-4 text-[13.5px]">
          <p className="text-[15px] font-bold">{emojiOf(order.store.logo)} {order.store.name}</p>
          <p className="flex items-start gap-1.5 text-ink-700"><MapPin size={14} className="mt-0.5 shrink-0 text-brand-500" /> {order.address}</p>
          {order.comment && <p className="rounded-lg bg-amber-50 p-2 text-[12px] text-amber-800">💬 {order.comment}</p>}
          <div className="flex items-center gap-1.5 text-ink-500"><UserRound size={13} /> Заказчик: {order.customer?.name ?? '— (ручной заказ)'}</div>
          <div className="flex items-center gap-1.5 text-ink-500"><Bike size={13} /> Курьер: {order.courier?.name ?? 'не назначен'}</div>
          <div className="flex items-center gap-1.5 text-ink-500"><Wallet size={13} /> {paymentLabel(order.paymentMethod, order.currency)}</div>
        </div>

        <div className="card p-4 text-[13.5px]">
          <p className="mb-1.5 text-[15px] font-bold">Состав</p>
          {order.items.map((i) => (
            <div key={i.id} className="flex justify-between py-0.5">
              <span>{i.name} ×{i.qty}</span>
              <span className="font-medium">{money(i.price * i.qty, order.currency)}</span>
            </div>
          ))}
          <div className="mt-2 space-y-1 border-t border-dashed border-ink-100 pt-2">
            <div className="flex justify-between text-ink-500"><span>Доставка</span><span>{money(order.deliveryFee, order.currency)}</span></div>
            <div className="flex justify-between font-extrabold"><span>Итого</span><span>{money(order.total, order.currency)}</span></div>
            {order.paymentMethod === 'frp' && (
              <>
                <div className="flex justify-between text-emerald-600"><span>Курьеру (40%)</span><span>{money(order.courierEarning || Math.floor(order.total * 0.4))}</span></div>
                <div className="flex justify-between text-emerald-600"><span>Кампании (60%)</span><span>{money(order.companyEarning || Math.floor(order.total * 0.6))}</span></div>
              </>
            )}
          </div>
        </div>

        <div className="card p-4">
          <p className="mb-2 text-[15px] font-bold">История статусов</p>
          <div className="space-y-2 text-[12.5px]">
            {order.events.map((e) => (
              <div key={e.id} className="flex gap-2.5">
                <span className="w-11 shrink-0 text-ink-300">{fmtTime(e.createdAt)}</span>
                <div>
                  <p className="font-semibold">{e.statusLabel}</p>
                  <p className="text-ink-500">{e.by}{e.note ? ` · ${e.note}` : ''}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
