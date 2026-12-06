import React, { useMemo, useState } from 'react';
import { Plus, Minus, Trash2, Loader2, Wallet, Banknote, CreditCard } from 'lucide-react';
import { useToast } from '../../context';
import { api, money } from '../../lib';
import type { Store } from '../../types';
import { Modal } from '../../components/ui';

interface Line {
  name: string;
  price: number;
  qty: number;
}

export default function ManualOrder({ open, onClose, stores, onCreated }: { open: boolean; onClose: () => void; stores: Store[]; onCreated: () => void }) {
  const { toast } = useToast();
  const [storeId, setStoreId] = useState('');
  const [lines, setLines] = useState<Line[]>([{ name: '', price: 0, qty: 1 }]);
  const [address, setAddress] = useState('');
  const [comment, setComment] = useState('');
  const [pay, setPay] = useState<'frp' | 'cash' | 'card'>('cash');
  const [currency, setCurrency] = useState<'BYN' | 'USD' | 'RUB'>('BYN');
  const [busy, setBusy] = useState(false);

  const store = stores.find((s) => s.id === storeId);
  const itemsTotal = useMemo(() => lines.reduce((s, l) => s + l.price * l.qty, 0), [lines]);
  const total = itemsTotal + (store?.deliveryFee ?? 0);

  const setLine = (i: number, patch: Partial<Line>) => setLines((s) => s.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const submit = async () => {
    if (!storeId) return toast('Выберите магазин', 'error');
    if (!address.trim()) return toast('Укажите адрес', 'error');
    const valid = lines.filter((l) => l.name.trim() && l.price > 0 && l.qty > 0);
    if (!valid.length) return toast('Добавьте хотя бы один товар', 'error');
    setBusy(true);
    try {
      await api('/orders/manual', {
        method: 'POST',
        json: { storeId, items: valid, address: address.trim(), comment: comment.trim() || undefined, paymentMethod: pay, currency: pay === 'card' ? currency : undefined },
      });
      toast('Ручной заказ создан — он уже в ленте курьеров', 'success');
      setLines([{ name: '', price: 0, qty: 1 }]);
      setAddress('');
      setComment('');
      onCreated();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Ручной заказ для курьера" maxW="max-w-lg">
      <div className="space-y-3">
        <div>
          <label className="label">Магазин</label>
          <select value={storeId} onChange={(e) => setStoreId(e.target.value)} className="input">
            <option value="">— выберите —</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          {store && <p className="mt-1 text-[11.5px] text-ink-500">Доставка: {money(store.deliveryFee)} {store.deliveryFee !== store.deliveryFeeBase && <span className="text-amber-600">(обычная {store.deliveryFeeBase})</span>}</p>}
        </div>

        <div>
          <label className="label">Товары</label>
          <div className="space-y-2">
            {lines.map((l, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <input value={l.name} onChange={(e) => setLine(i, { name: e.target.value })} placeholder="Название" className="input !px-2.5 !py-2 flex-1 text-[13px]" maxLength={100} />
                <input
                  value={l.price || ''}
                  onChange={(e) => setLine(i, { price: parseInt(e.target.value || '0', 10) })}
                  inputMode="numeric"
                  placeholder="Цена"
                  className="input w-[72px] !px-2 !py-2 text-[13px]"
                />
                <div className="flex items-center rounded-lg bg-ink-100">
                  <button onClick={() => setLine(i, { qty: Math.max(1, l.qty - 1) })} className="p-1.5"><Minus size={12} /></button>
                  <span className="w-5 text-center text-[12px] font-bold">{l.qty}</span>
                  <button onClick={() => setLine(i, { qty: l.qty + 1 })} className="p-1.5"><Plus size={12} /></button>
                </div>
                <button onClick={() => setLines((s) => s.filter((_, idx) => idx !== i))} className="p-1 text-ink-300 hover:text-red-500"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
          <button onClick={() => setLines((s) => [...s, { name: '', price: 0, qty: 1 }])} className="btn-ghost btn-sm mt-1.5 !px-1">
            <Plus size={14} /> Добавить товар
          </button>
        </div>

        <div>
          <label className="label">Адрес доставки</label>
          <textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={2} className="input resize-none" placeholder="RP-адрес в свободной форме" maxLength={300} />
          <input value={comment} onChange={(e) => setComment(e.target.value)} className="input mt-2 text-[13px]" placeholder="Комментарий курьеру" maxLength={500} />
        </div>

        <div>
          <label className="label">Оплата</label>
          <div className="grid grid-cols-3 gap-2">
            {([
              ['frp', 'FRP$', <Wallet size={15} key="w" />],
              ['cash', 'Наличные', <Banknote size={15} key="b" />],
              ['card', 'Карта', <CreditCard size={15} key="c" />],
            ] as const).map(([id, label, icon]) => (
              <button key={id} onClick={() => setPay(id)} className={`flex flex-col items-center gap-1 rounded-xl border-2 py-2.5 text-[12px] font-semibold ${pay === id ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-ink-100 text-ink-700'}`}>
                {icon} {label}
              </button>
            ))}
          </div>
          {pay === 'card' && (
            <div className="mt-2 flex gap-2">
              {(['BYN', 'USD', 'RUB'] as const).map((c) => (
                <button key={c} onClick={() => setCurrency(c)} className={`chip !py-1 text-[12px] ${currency === c ? 'chip-active' : 'chip-idle'}`}>{c === 'USD' ? '$' : c}</button>
              ))}
            </div>
          )}
          {pay === 'frp' && <p className="mt-1.5 text-[11.5px] text-ink-500">Сумма спишется с кошелька кампании при создании.</p>}
        </div>

        <div className="flex items-center justify-between rounded-xl bg-ink-100/60 px-3 py-2.5 text-[14px]">
          <span className="text-ink-500">Итого</span>
          <span className="font-extrabold">{money(total, pay === 'card' ? currency : pay === 'frp' ? 'FRP' : 'BYN')}</span>
        </div>

        <button onClick={submit} disabled={busy} className="btn-primary w-full py-3">
          {busy ? <Loader2 size={17} className="animate-spin" /> : 'Создать заказ'}
        </button>
      </div>
    </Modal>
  );
}
