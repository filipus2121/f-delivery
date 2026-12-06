import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ReceiptText, XCircle, Loader2 } from 'lucide-react';
import { useApi, useBus, useToast } from '../../context';
import { PageHeader, Spinner, EmptyState, StatusBadge, Modal } from '../../components/ui';
import { api, emojiOf, fmtDateTime, money, paymentShort } from '../../lib';
import type { Order } from '../../types';

export default function AdminOrders() {
  const nav = useNavigate();
  const { toast } = useToast();
  const { data: orders, loading, reload } = useApi<Order[]>('/admin/orders');
  const [query, setQuery] = useState('');
  const [cancel, setCancel] = useState<Order | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useBus('order:update', () => reload());

  const filtered = useMemo(() => {
    if (!orders) return [];
    return orders.filter((o) => !query || `${o.number} ${o.store?.name} ${o.customer?.name ?? ''} ${o.address}`.toLowerCase().includes(query.toLowerCase()));
  }, [orders, query]);

  const doCancel = async () => {
    if (!cancel) return;
    setBusy(true);
    try {
      await api(`/admin/orders/${cancel.id}/cancel`, { method: 'POST', json: { reason: reason || 'Отменён администратором' } });
      toast('Заказ отменён', 'success');
      setCancel(null);
      setReason('');
      reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Все заказы" subtitle={orders ? `${orders.length} всего` : undefined} />
      <div className="px-4">
        <div className="mb-3 flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 shadow-card">
          <Search size={16} className="text-ink-300" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Номер, магазин, заказчик, адрес" className="w-full bg-transparent text-[14px]" />
        </div>
        {loading ? (
          <Spinner />
        ) : !filtered.length ? (
          <EmptyState icon={<ReceiptText size={26} />} title="Заказов не найдено" />
        ) : (
          <div className="space-y-2">
            {filtered.map((o) => (
              <div key={o.id} className="card p-3.5">
                <button onClick={() => nav(`/admin/orders/${o.id}`)} className="w-full text-left">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="text-lg">{emojiOf(o.store?.logo ?? '🏪')}</span>
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-bold">№{o.number} · {o.store?.name}</p>
                        <p className="text-[10.5px] text-ink-500">
                          {fmtDateTime(o.createdAt)} · заказчик: {o.customer?.name ?? 'ручной заказ'}
                          {o.courier?.name ? ` · курьер: ${o.courier.name}` : ''}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={o.status} size="sm" />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-[11px] text-ink-500">{paymentShort(o.paymentMethod)} · {o.items?.reduce((s, i) => s + i.qty, 0)} тов.</span>
                    <span className="text-[14px] font-extrabold">{money(o.total, o.currency)}</span>
                  </div>
                </button>
                {!['delivered', 'cancelled'].includes(o.status) && (
                  <button onClick={() => setCancel(o)} className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg bg-red-50 py-1.5 text-[12px] font-semibold text-red-600">
                    <XCircle size={13} /> Отменить заказ
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={!!cancel} onClose={() => setCancel(null)} title={`Отменить заказ №${cancel?.number ?? ''}`}>
        <p className="text-[13px] text-ink-500">Если заказ был оплачен FRP$, деньги автоматически вернутся заказчику. Все стороны получат уведомление.</p>
        <input value={reason} onChange={(e) => setReason(e.target.value)} className="input mt-3" placeholder="Причина отмены" maxLength={300} />
        <button onClick={doCancel} disabled={busy} className="btn mt-3 w-full bg-red-500 py-3 text-white">
          {busy ? <Loader2 size={17} className="animate-spin" /> : 'Отменить заказ'}
        </button>
      </Modal>
    </div>
  );
}
