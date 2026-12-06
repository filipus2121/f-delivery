import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bike, MapPin, Wallet, Banknote, CreditCard, StickyNote, ChevronDown, Check, Loader2,
  PackageCheck, Copy, Phone, CircleDollarSign, Navigation, Package,
} from 'lucide-react';
import { useApi, useBus, useToast } from '../../context';
import { PageHeader, Spinner, EmptyState, StatusBadge, Modal } from '../../components/ui';
import { api, emojiOf, fmtDateTime, money, paymentLabel } from '../../lib';
import type { Order } from '../../types';

export default function CourierOrders() {
  const { toast } = useToast();
  const { data: orders, loading, reload } = useApi<Order[]>('/orders');
  const [tab, setTab] = useState<'active' | 'done'>('active');
  const [open, setOpen] = useState<Order | null>(null);
  const [busy, setBusy] = useState('');

  useBus('order:update', () => reload());

  const active = useMemo(() => (orders ?? []).filter((o) => !['delivered', 'cancelled'].includes(o.status)), [orders]);
  const done = useMemo(() => (orders ?? []).filter((o) => ['delivered', 'cancelled'].includes(o.status)), [orders]);
  const list = tab === 'active' ? active : done;

  const act = async (o: Order, action: 'confirm-payment' | 'pickup' | 'deliver') => {
    setBusy(action);
    try {
      await api(`/orders/${o.id}/${action}`, { method: 'POST' });
      toast(
        action === 'confirm-payment' ? 'Оплата подтверждена' : action === 'pickup' ? 'Вы забрали заказ — в путь!' : 'Заказ доставлен! Деньги начислены.',
        'success',
      );
      setOpen(null);
      reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  };

  const copy = (t: string) => {
    navigator.clipboard?.writeText(t);
    toast('Скопировано', 'success');
  };

  const actionFor = (o: Order) => {
    if (o.status === 'awaiting_payment') {
      return { label: 'Подтвердить получение оплаты', icon: <CircleDollarSign size={18} />, act: () => act(o, 'confirm-payment'), cls: 'bg-orange-500' };
    }
    if (o.status === 'courier_accepted') {
      return { label: 'Забрал в магазине — в путь', icon: <PackageCheck size={18} />, act: () => act(o, 'pickup'), cls: 'bg-brand-500' };
    }
    if (o.status === 'delivering') {
      return { label: 'Доставил заказ', icon: <Check size={18} />, act: () => act(o, 'deliver'), cls: 'bg-emerald-600' };
    }
    return null;
  };

  return (
    <div className="pb-6">
      <PageHeader title="Мои заказы" subtitle={active.length ? `${active.length} в работе` : 'Свободен'} />

      <div className="px-4">
        <div className="mb-3 flex gap-2">
          <button onClick={() => setTab('active')} className={`chip ${tab === 'active' ? 'chip-active' : 'chip-idle'}`}>
            В работе {!!active.length && `· ${active.length}`}
          </button>
          <button onClick={() => setTab('done')} className={`chip ${tab === 'done' ? 'chip-active' : 'chip-idle'}`}>
            Завершённые
          </button>
        </div>

        {loading ? (
          <Spinner />
        ) : list.length === 0 ? (
          <EmptyState icon={<Bike size={26} />} title={tab === 'active' ? 'Нет активных заказов' : 'Здесь пока пусто'} text={tab === 'active' ? 'Примите заказ в ленте — он появится здесь.' : undefined} action={tab === 'active' ? <Link to="/courier" className="btn-primary btn-sm">В ленту</Link> : undefined} />
        ) : (
          <div className="space-y-2.5">
            {list.map((o) => {
              const a = actionFor(o);
              const cardValue = o.courier?.cardDetails?.[o.currency === 'USD' ? 'USD' : o.currency === 'RUB' ? 'RUB' : 'BYN'];
              return (
                <div key={o.id} className="card p-4">
                  <button onClick={() => setOpen(o)} className="w-full text-left">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="text-xl">{emojiOf(o.store.logo)}</span>
                        <div className="min-w-0">
                          <p className="truncate text-[14.5px] font-bold">{o.store.name}</p>
                          <p className="text-[11.5px] text-ink-500">№{o.number} · {fmtDateTime(o.createdAt)}</p>
                        </div>
                      </div>
                      <StatusBadge status={o.status} />
                    </div>
                    <p className="mt-2 flex items-start gap-1.5 text-[12.5px] text-ink-700">
                      <MapPin size={13} className="mt-0.5 shrink-0 text-brand-500" /> {o.address}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="badge bg-ink-100 text-ink-700">
                        {o.paymentMethod === 'frp' ? <Wallet size={11} className="mr-1" /> : o.paymentMethod === 'cash' ? <Banknote size={11} className="mr-1" /> : <CreditCard size={11} className="mr-1" />}
                        {paymentLabel(o.paymentMethod, o.currency)}
                      </span>
                      <span className="badge bg-ink-100 text-ink-700">{money(o.total, o.paymentMethod === 'frp' ? 'FRP' : o.currency)}</span>
                      {o.paymentMethod === 'cash' && <span className="badge bg-orange-50 text-orange-700">взять наличными</span>}
                      {o.status === 'delivered' && o.courierEarning ? <span className="badge bg-emerald-50 text-emerald-700">+{money(o.courierEarning)}</span> : null}
                    </div>
                    {o.comment && (
                      <p className="mt-1.5 flex items-start gap-1 rounded-lg bg-amber-50 px-2 py-1.5 text-[11.5px] text-amber-800">
                        <StickyNote size={12} className="mt-0.5 shrink-0" /> {o.comment}
                      </p>
                    )}
                  </button>

                  {o.status === 'awaiting_payment' && cardValue && (
                    <button onClick={() => copy(cardValue)} className="mt-2 flex w-full items-center justify-between rounded-xl bg-orange-50 px-3 py-2 text-left">
                      <span className="text-[11.5px] text-orange-800">Ваша карта ({o.currency}): <b className="font-mono">{cardValue}</b></span>
                      <Copy size={13} className="text-orange-600" />
                    </button>
                  )}

                  {a && (
                    <button onClick={a.act} disabled={!!busy} className={`btn mt-2.5 w-full py-3 text-white ${a.cls}`}>
                      {busy ? <Loader2 size={17} className="animate-spin" /> : <>{a.icon} {a.label}</>}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? `Заказ №${open.number}` : ''}>
        {open && (
          <div className="space-y-3">
            <StatusBadge status={open.status} />
            <div className="rounded-xl bg-ink-100/60 p-3 text-[13px]">
              <p className="font-semibold">Адрес доставки</p>
              <p className="mt-0.5">{open.address}</p>
              {open.comment && <p className="mt-1 text-[12px] text-amber-800">💬 {open.comment}</p>}
              {open.phone && (
                <a href={`tel:${open.phone}`} className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-600">
                  <Phone size={12} /> {open.phone}
                </a>
              )}
            </div>
            <div>
              <p className="mb-1 text-[12.5px] font-semibold text-ink-500">Состав заказа</p>
              {open.items.map((i) => (
                <div key={i.id} className="flex justify-between py-0.5 text-[13px]">
                  <span>{i.name} ×{i.qty}</span>
                  <span className="font-medium">{money(i.price * i.qty, open.paymentMethod === 'frp' ? 'FRP' : open.currency)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between border-t border-dashed border-ink-100 pt-2 text-[14px] font-extrabold">
              <span>Итого</span>
              <span>{money(open.total, open.paymentMethod === 'frp' ? 'FRP' : open.currency)}</span>
            </div>
            {open.paymentMethod === 'cash' && (
              <div className="rounded-xl bg-orange-50 p-3 text-[12.5px] font-semibold text-orange-800">Возьмите наличными с заказчика: {money(open.total, 'BYN')}. Вся сумма — ваша.</div>
            )}
            {open.paymentMethod === 'frp' && open.status !== 'delivered' && (
              <div className="rounded-xl bg-brand-50 p-3 text-[12.5px] text-brand-700">После доставки начислим <b>{Math.floor(open.total * 0.4)} FRP$</b> (40%).</div>
            )}
            {open.customer?.name && <p className="text-[12px] text-ink-500">Заказчик: {open.customer.name}</p>}
            {actionFor(open) && (
              <button onClick={actionFor(open)!.act} disabled={!!busy} className={`btn w-full py-3 text-white ${actionFor(open)!.cls}`}>
                {busy ? <Loader2 size={17} className="animate-spin" /> : <>{actionFor(open)!.icon} {actionFor(open)!.label}</>}
              </button>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
