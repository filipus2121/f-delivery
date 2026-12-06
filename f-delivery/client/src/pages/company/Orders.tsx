import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Inbox, Check, ChefHat, PackageCheck, MapPin, StickyNote, Loader2, Plus, XCircle, UserPlus, Wallet, Banknote, CreditCard, Bike,
} from 'lucide-react';
import { useApi, useBus, useToast } from '../../context';
import { PageHeader, Spinner, EmptyState, StatusBadge, Modal, Notice } from '../../components/ui';
import { api, emojiOf, fmtDateTime, money, paymentShort } from '../../lib';
import type { Order, Store } from '../../types';
import ManualOrder from './ManualOrder';

type Tab = 'new' | 'cooking' | 'searching' | 'active' | 'done';

const TABS: { id: Tab; label: string }[] = [
  { id: 'new', label: 'Новые' },
  { id: 'cooking', label: 'Готовятся' },
  { id: 'searching', label: 'У курьеров' },
  { id: 'active', label: 'В доставке' },
  { id: 'done', label: 'Завершённые' },
];

export default function CompanyOrders() {
  const { toast } = useToast();
  const { data: orders, loading, reload } = useApi<Order[]>('/orders');
  const { data: stores } = useApi<Store[]>('/stores/company/mine');
  const { data: couriers } = useApi<{ id: string; name: string; login: string }[]>('/couriers');
  const [tab, setTab] = useState<Tab>('new');
  const [busy, setBusy] = useState('');
  const [assignOrder, setAssignOrder] = useState<Order | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

  useBus('order:update', () => reload());

  const filtered = useMemo(() => {
    const list = orders ?? [];
    switch (tab) {
      case 'new': return list.filter((o) => ['created'].includes(o.status));
      case 'cooking': return list.filter((o) => ['accepted', 'preparing', 'ready'].includes(o.status));
      case 'searching': return list.filter((o) => o.status === 'searching');
      case 'active': return list.filter((o) => ['courier_accepted', 'awaiting_payment', 'delivering'].includes(o.status));
      case 'done': return list.filter((o) => ['delivered', 'cancelled'].includes(o.status));
    }
  }, [orders, tab]);

  const counts = useMemo(() => {
    const list = orders ?? [];
    return {
      new: list.filter((o) => o.status === 'created').length,
      cooking: list.filter((o) => ['accepted', 'preparing', 'ready'].includes(o.status)).length,
      searching: list.filter((o) => o.status === 'searching').length,
      active: list.filter((o) => ['courier_accepted', 'awaiting_payment', 'delivering'].includes(o.status)).length,
      done: 0,
    } as Record<Tab, number>;
  }, [orders]);

  const act = async (o: Order, action: 'accept' | 'prepare' | 'ready' | 'cancel') => {
    setBusy(o.id + action);
    try {
      if (action === 'cancel') {
        await api(`/orders/${o.id}/cancel`, { method: 'POST', json: { reason: 'Отменён магазином' } });
      } else {
        await api(`/orders/${o.id}/${action}`, { method: 'POST' });
      }
      toast(
        action === 'accept' ? 'Заказ принят' : action === 'prepare' ? 'Заказ готовится' : action === 'ready' ? 'Заказ готов, ищем курьера' : 'Заказ отменён',
        'success',
      );
      reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  };

  const assign = async (courierId: string) => {
    if (!assignOrder) return;
    setBusy('assign');
    try {
      await api(`/orders/${assignOrder.id}/assign`, { method: 'POST', json: { courierId } });
      toast('Курьер назначен', 'success');
      setAssignOrder(null);
      reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Заказы магазинов" right={
        <button onClick={() => setManualOpen(true)} className="btn-primary btn-sm !py-2"><Plus size={15} /> Ручной заказ</button>
      } />

      <div className="flex gap-2 overflow-x-auto px-4 pb-3">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`chip ${tab === t.id ? 'chip-active' : 'chip-idle'}`}>
            {t.label} {counts[t.id] > 0 && <span className={`rounded-full px-1.5 text-[10.5px] ${tab === t.id ? 'bg-white/20' : 'bg-brand-50 text-brand-600'}`}>{counts[t.id]}</span>}
          </button>
        ))}
      </div>

      <div className="space-y-2.5 px-4">
        {loading ? (
          <Spinner />
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Inbox size={26} />} title="Здесь пусто" text="Новые заказы появятся автоматически — включите уведомления, чтобы не пропустить." />
        ) : (
          filtered.map((o) => (
            <div key={o.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="text-xl">{emojiOf(o.store.logo)}</span>
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-bold">№{o.number} · {o.store.name}</p>
                    <p className="text-[11.5px] text-ink-500">
                      {fmtDateTime(o.createdAt)} {o.origin === 'manual' && <span className="badge ml-1 bg-violet-50 text-violet-600">ручной</span>}
                    </p>
                  </div>
                </div>
                <StatusBadge status={o.status} />
              </div>

              <div className="mt-2 space-y-1 text-[13px]">
                {o.items.map((i) => (
                  <div key={i.id} className="flex justify-between gap-3">
                    <span className="text-ink-700">{i.name} <span className="text-ink-300">×{i.qty}</span></span>
                    <span className="shrink-0 font-medium">{money(i.price * i.qty, o.currency)}</span>
                  </div>
                ))}
              </div>

              <div className="mt-2 flex items-center justify-between border-t border-dashed border-ink-100 pt-2">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="badge bg-ink-100 text-ink-700">
                    {o.paymentMethod === 'frp' ? <Wallet size={11} className="mr-1" /> : o.paymentMethod === 'cash' ? <Banknote size={11} className="mr-1" /> : <CreditCard size={11} className="mr-1" />}
                    {paymentShort(o.paymentMethod)}
                  </span>
                  {o.paymentMethod === 'frp' && <span className="badge bg-emerald-50 text-emerald-700">вам 60%: {Math.floor(o.total * 0.6)} FRP$</span>}
                  {o.courier && <span className="badge bg-sky-50 text-sky-700"><Bike size={11} className="mr-1" /> {o.courier.name}</span>}
                </div>
                <span className="text-[15px] font-extrabold">{money(o.total, o.currency)}</span>
              </div>

              <p className="mt-1.5 flex items-start gap-1 text-[12px] text-ink-500">
                <MapPin size={12} className="mt-0.5 shrink-0 text-brand-500" /> {o.address}
              </p>
              {o.comment && <p className="mt-1 flex items-start gap-1 rounded-lg bg-amber-50 px-2 py-1.5 text-[11.5px] text-amber-800"><StickyNote size={12} className="mt-0.5 shrink-0" /> {o.comment}</p>}

              {/* Кнопки статусов */}
              <div className="mt-2.5 flex gap-2">
                {o.status === 'created' && (
                  <>
                    <button onClick={() => act(o, 'accept')} disabled={!!busy} className="btn-primary flex-1 btn-sm">
                      {busy === o.id + 'accept' ? <Loader2 size={14} className="animate-spin" /> : <><Check size={14} /> Принять</>}
                    </button>
                    <button onClick={() => act(o, 'cancel')} disabled={!!busy} className="btn btn-sm bg-red-50 px-3 text-red-600">
                      <XCircle size={14} /> Отклонить
                    </button>
                  </>
                )}
                {o.status === 'accepted' && (
                  <button onClick={() => act(o, 'prepare')} disabled={!!busy} className="btn-primary flex-1 btn-sm">
                    {busy === o.id + 'prepare' ? <Loader2 size={14} className="animate-spin" /> : <><ChefHat size={14} /> Начать готовить</>}
                  </button>
                )}
                {o.status === 'preparing' && (
                  <button onClick={() => act(o, 'ready')} disabled={!!busy} className="btn-primary flex-1 btn-sm">
                    {busy === o.id + 'ready' ? <Loader2 size={14} className="animate-spin" /> : <><PackageCheck size={14} /> Готов к выдаче</>}
                  </button>
                )}
                {o.status === 'searching' && (
                  <button onClick={() => setAssignOrder(o)} className="btn-secondary btn-sm flex-1">
                    <UserPlus size={14} /> Назначить курьера
                  </button>
                )}
                {o.status === 'awaiting_payment' && <Notice tone="amber" title="Ожидаем подтверждение оплаты курьером" />}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Модалка назначения */}
      <Modal open={!!assignOrder} onClose={() => setAssignOrder(null)} title="Назначить курьера">
        <div className="space-y-2">
          {(couriers ?? []).map((c) => (
            <button key={c.id} onClick={() => assign(c.id)} disabled={busy === 'assign'} className="flex w-full items-center gap-3 rounded-xl bg-ink-100/60 p-3 text-left hover:bg-ink-100">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-white font-bold text-brand-500 shadow-card">{c.name.charAt(0)}</span>
              <span className="flex-1">
                <span className="block text-[13.5px] font-semibold">{c.name}</span>
                <span className="block text-[11.5px] text-ink-500">@{c.login}</span>
              </span>
              <UserPlus size={16} className="text-brand-500" />
            </button>
          ))}
          {!couriers?.length && <p className="text-sm text-ink-500">Курьеров пока нет.</p>}
        </div>
      </Modal>

      <ManualOrder open={manualOpen} onClose={() => setManualOpen(false)} stores={stores ?? []} onCreated={() => { setManualOpen(false); reload(); }} />
    </div>
  );
}
