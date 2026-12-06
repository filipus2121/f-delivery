import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bike, MapPin, Clock, Wallet, Banknote, CreditCard, StickyNote, RefreshCw, Radio, ChevronDown, Check, Loader2, AlertTriangle } from 'lucide-react';
import { useApi, useAuth, useBus, useToast } from '../../context';
import { BellButton } from '../../components/nav';
import { Spinner, EmptyState, Modal, Notice } from '../../components/ui';
import { api, emojiOf, fmtTime, money, paymentShort } from '../../lib';
import type { Order } from '../../types';

export default function CourierFeed() {
  const { user } = useAuth();
  const { toast } = useToast();
  const nav = useNavigate();
  const { data: orders, loading, reload } = useApi<Order[]>('/orders/feed');
  const { data: me } = useApi<{ cardDetails?: Record<string, string> | null }>('/auth/me');
  const [detail, setDetail] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

  useBus('feed:update', () => reload());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const hasCard = useMemo(() => me?.cardDetails && Object.values(me.cardDetails).some((v) => v && v.trim()), [me]);

  const accept = async (o: Order) => {
    setBusy(true);
    try {
      await api(`/orders/${o.id}/courier-accept`, { method: 'POST' });
      toast(o.paymentMethod === 'card' ? 'Заказ принят! Подтвердите оплату от заказчика.' : 'Заказ принят!', 'success');
      setDetail(null);
      nav('/courier/orders');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-6">
      <header className="sticky top-0 z-30 bg-[#F5F5F7]/95 backdrop-blur">
        <div className="flex items-center justify-between px-4 pb-2 pt-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-brand-500">F.Доставка</p>
            <h1 className="text-[23px] font-extrabold leading-tight">Лента заказов</h1>
            <p className="text-[12.5px] text-ink-500">Привет, {user?.name.split(' ')[0]}! Забирай заказы первым.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={reload} className="rounded-full bg-white p-2.5 shadow-card"><RefreshCw size={17} /></button>
            <BellButton />
          </div>
        </div>
        <div className="flex items-center gap-1.5 px-4 pb-2 text-[11.5px] font-medium text-emerald-600">
          <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" /></span>
          <Radio size={12} /> Обновляется в реальном времени
        </div>
      </header>

      <div className="space-y-2.5 px-4 pt-1">
        {!hasCard && (
          <Notice
            tone="amber"
            icon={<AlertTriangle size={16} />}
            title="Укажите реквизиты карты"
            text="Без них вы не сможете брать заказы с оплатой картой. Профиль → Реквизиты карты."
          />
        )}
        {loading ? (
          <Spinner label="Ищем заказы..." />
        ) : !orders?.length ? (
          <EmptyState icon={<Bike size={26} />} title="Пока заказов нет" text="Новые заказы появятся здесь автоматически. Можно немного отдохнуть ☕" action={<button onClick={reload} className="btn-secondary btn-sm">Обновить</button>} />
        ) : (
          orders.map((o) => {
            const left = o.searchDeadline ? Math.max(0, Math.floor((new Date(o.searchDeadline).getTime() - now) / 1000)) : null;
            return (
              <button key={o.id} onClick={() => setDetail(o)} className="card w-full p-4 text-left active:scale-[.995] transition">
                <div className="flex items-start gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-2xl">{emojiOf(o.store.logo)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[15px] font-bold">{o.store.name}</p>
                      <span className="shrink-0 text-[16px] font-extrabold">{money(o.paymentMethod === 'frp' ? o.total : o.total, o.paymentMethod === 'frp' ? 'FRP' : 'BYN')}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-ink-500">
                      <span className="flex items-center gap-1"><MapPin size={12} /> {o.address.length > 40 ? o.address.slice(0, 40) + '…' : o.address}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="badge bg-ink-100 text-ink-700">
                        {o.paymentMethod === 'frp' ? <Wallet size={11} className="mr-1" /> : o.paymentMethod === 'cash' ? <Banknote size={11} className="mr-1" /> : <CreditCard size={11} className="mr-1" />}
                        {paymentShort(o.paymentMethod)}
                        {o.paymentMethod === 'cash' && ` · взять ${money(o.total, 'BYN')}`}
                      </span>
                      <span className="badge bg-ink-100 text-ink-700">{o.items.reduce((s, i) => s + i.qty, 0)} тов.</span>
                      {left !== null && (
                        <span className={`badge ${left < 120 ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'}`}>
                          <Clock size={11} className="mr-1" /> {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
                        </span>
                      )}
                      {o.paymentMethod === 'frp' && (
                        <span className="badge bg-emerald-50 text-emerald-700">+{Math.floor(o.total * 0.4)} FRP$ вам</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-dashed border-ink-100 pt-2 text-[11.5px] text-ink-300">
                  <span>№{o.number} · создан {fmtTime(o.createdAt)}</span>
                  <span className="flex items-center gap-0.5 font-semibold text-brand-500">Подробнее <ChevronDown size={13} className="-rotate-90" /></span>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Детали + принять */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? `Заказ №${detail.number}` : ''}>
        {detail && (
          <div className="space-y-3">
            <div className="rounded-xl bg-ink-100/60 p-3">
              <p className="flex items-center gap-1.5 text-[13.5px] font-bold"><MapPin size={14} className="text-brand-500" /> {detail.address}</p>
              {detail.comment && <p className="mt-1 flex items-start gap-1.5 text-[12px] text-ink-600"><StickyNote size={13} className="mt-0.5 shrink-0" /> {detail.comment}</p>}
            </div>
            <div>
              <p className="mb-1 text-[12.5px] font-semibold text-ink-500">Забрать в «{detail.store.name}»</p>
              {detail.items.map((i) => (
                <div key={i.id} className="flex justify-between py-0.5 text-[13px]">
                  <span>{i.name} ×{i.qty}</span>
                  <span className="font-medium">{money(i.price * i.qty, detail.paymentMethod === 'frp' ? 'FRP' : 'BYN')}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1 border-t border-dashed border-ink-100 pt-2 text-[13px]">
              <div className="flex justify-between text-ink-500"><span>Доставка</span><span>{money(detail.deliveryFee)}</span></div>
              <div className="flex justify-between font-extrabold"><span>Итого</span><span>{money(detail.total, detail.paymentMethod === 'frp' ? 'FRP' : 'BYN')}</span></div>
            </div>
            <div className="rounded-xl bg-brand-50 p-3 text-[12.5px] leading-relaxed text-brand-700">
              {detail.paymentMethod === 'frp' && <>Оплачено с кошелька. Вы получите <b>{Math.floor(detail.total * 0.4)} FRP$ (40%)</b> после доставки.</>}
              {detail.paymentMethod === 'cash' && <>Возьмите наличными <b>{money(detail.total, 'BYN')}</b> при вручении. Вся сумма — ваша.</>}
              {detail.paymentMethod === 'card' && <>Заказчик переведёт <b>{money(detail.total, detail.currency)}</b> на вашу карту. Подтвердите получение — и в путь.</>}
            </div>
            <button onClick={() => accept(detail)} disabled={busy} className="btn-primary w-full py-3.5">
              {busy ? <Loader2 size={18} className="animate-spin" /> : <><Check size={18} /> Принять заказ</>}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
