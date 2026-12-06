import React, { useMemo, useState } from 'react';
import { Wallet as WalletIcon, Search, ScrollText, Loader2, SlidersHorizontal, Store as StoreIcon } from 'lucide-react';
import { useApi, useToast } from '../../context';
import { PageHeader, Spinner, Modal } from '../../components/ui';
import { api, fmtDateTime, money, ROLE_LABEL } from '../../lib';

type WalletRow = { id: string; balance: number; user: { id: string; name: string; login: string; role: string } };
type Tx = { id: string; amount: number; balanceAfter: number; type: string; comment?: string | null; createdAt: string; wallet: { user: { name: string; login: string; role: string } } };
type StoreRow = { id: string; name: string; logo: string; open: boolean; deliveryFee: number; deliveryFeeBase: number; company: { name: string; login: string }; _count: { products: number; orders: number } };

const TYPE_LABEL: Record<string, string> = {
  order_payment: 'Оплата заказа',
  order_income: 'Доход за заказ',
  order_refund: 'Возврат',
  topup: 'Пополнение',
  withdraw: 'Вывод',
  admin_adjust: 'Корректировка',
};

export default function AdminWallets() {
  const { toast } = useToast();
  const { data: wallets, loading: lw, reload: rw } = useApi<WalletRow[]>('/admin/wallets');
  const { data: txs, loading: lt, reload: rt } = useApi<Tx[]>('/admin/transactions');
  const { data: stores } = useApi<StoreRow[]>('/admin/stores');
  const [tab, setTab] = useState<'wallets' | 'audit' | 'stores'>('wallets');
  const [query, setQuery] = useState('');
  const [adjust, setAdjust] = useState<WalletRow | null>(null);
  const [amount, setAmount] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  const filteredW = useMemo(() => (wallets ?? []).filter((w) => !query || `${w.user.name} ${w.user.login}`.toLowerCase().includes(query.toLowerCase())), [wallets, query]);
  const filteredTx = useMemo(() => (txs ?? []).filter((t) => !query || `${t.wallet.user.name} ${t.wallet.user.login} ${t.comment ?? ''} ${TYPE_LABEL[t.type] ?? ''}`.toLowerCase().includes(query.toLowerCase())), [txs, query]);

  const doAdjust = async () => {
    if (!adjust) return;
    const v = parseInt(amount, 10);
    if (!Number.isInteger(v) || v === 0) return toast('Сумма не может быть 0', 'error');
    if (comment.trim().length < 3) return toast('Комментарий обязателен', 'error');
    setBusy(true);
    try {
      await api(`/admin/wallets/${adjust.user.id}/adjust`, { method: 'POST', json: { amount: v, comment: comment.trim() } });
      toast('Баланс скорректирован', 'success');
      setAdjust(null);
      setAmount('');
      setComment('');
      rw();
      rt();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Финансы" subtitle="Кошельки, аудит и магазины" />
      <div className="px-4">
        <div className="mb-3 flex gap-2 overflow-x-auto">
          <button onClick={() => setTab('wallets')} className={`chip ${tab === 'wallets' ? 'chip-active' : 'chip-idle'}`}><WalletIcon size={14} /> Кошельки</button>
          <button onClick={() => setTab('audit')} className={`chip ${tab === 'audit' ? 'chip-active' : 'chip-idle'}`}><ScrollText size={14} /> Аудит</button>
          <button onClick={() => setTab('stores')} className={`chip ${tab === 'stores' ? 'chip-active' : 'chip-idle'}`}><StoreIcon size={14} /> Магазины</button>
        </div>

        {tab !== 'stores' && (
          <div className="mb-3 flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 shadow-card">
            <Search size={16} className="text-ink-300" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск по имени, логину, комментарию" className="w-full bg-transparent text-[14px]" />
          </div>
        )}

        {tab === 'wallets' && (
          lw ? <Spinner /> : (
            <div className="space-y-2">
              {filteredW.map((w) => (
                <div key={w.id} className="card flex items-center gap-3 p-3.5">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-sm font-extrabold text-white">{w.user.name.charAt(0)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold">{w.user.name}</p>
                    <p className="text-[11px] text-ink-500">@{w.user.login} · {ROLE_LABEL[w.user.role as keyof typeof ROLE_LABEL]}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[14.5px] font-extrabold">{money(w.balance)}</p>
                  </div>
                  <button onClick={() => setAdjust(w)} className="rounded-lg bg-ink-100 p-2 text-ink-700 hover:bg-ink-100/70">
                    <SlidersHorizontal size={14} />
                  </button>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'audit' && (
          lt ? <Spinner /> : (
            <div className="card divide-y divide-ink-100/70">
              {filteredTx.map((t) => (
                <div key={t.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-semibold">{TYPE_LABEL[t.type] ?? t.type} · {t.wallet.user.name}</p>
                    <p className="truncate text-[10.5px] text-ink-500">{t.comment || '—'}</p>
                    <p className="text-[10px] text-ink-300">{fmtDateTime(t.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className={`text-[13px] font-bold ${t.amount >= 0 ? 'text-emerald-600' : t.amount < 0 ? 'text-red-500' : 'text-ink-300'}`}>
                      {t.amount > 0 ? '+' : ''}{new Intl.NumberFormat('ru-RU').format(t.amount)}
                    </p>
                    <p className="text-[10px] text-ink-300">→ {new Intl.NumberFormat('ru-RU').format(t.balanceAfter)}</p>
                  </div>
                </div>
              ))}
              {!filteredTx.length && <p className="p-6 text-center text-sm text-ink-300">Операций нет</p>}
            </div>
          )
        )}

        {tab === 'stores' && (
          <div className="space-y-2">
            {(stores ?? []).map((s) => (
              <div key={s.id} className="card flex items-center gap-3 p-3.5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-xl">{s.logo}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold">{s.name} {!s.open && <span className="badge ml-1 bg-red-50 text-red-500">закрыт</span>}</p>
                  <p className="text-[11px] text-ink-500">{s.company.name} · {s._count.products} товаров · {s._count.orders} заказов</p>
                </div>
                <div className="text-right">
                  <p className={`text-[12.5px] font-bold ${s.deliveryFee < s.deliveryFeeBase ? 'text-blue-600' : s.deliveryFee === s.deliveryFeeBase ? 'text-emerald-600' : (s.deliveryFee - s.deliveryFeeBase) / s.deliveryFeeBase <= 0.1 ? 'text-amber-500' : 'text-red-600'}`}>
                    {money(s.deliveryFee)}
                  </p>
                  <p className="text-[10px] text-ink-300">дост. (обыч. {s.deliveryFeeBase})</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={!!adjust} onClose={() => setAdjust(null)} title={`Корректировка: ${adjust?.user.name ?? ''}`}>
        <p className="text-[13px] text-ink-500">Баланс: <b className="text-ink-900">{money(adjust?.balance ?? 0)}</b></p>
        <label className="label mt-3">Сумма (+ зачислить / − списать)</label>
        <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d-]/g, ''))} className="input" placeholder="500 или -100" />
        <label className="label mt-2.5">Комментарий (обязателен для аудита)</label>
        <input value={comment} onChange={(e) => setComment(e.target.value)} className="input" placeholder="Причина корректировки" maxLength={300} />
        <button onClick={doAdjust} disabled={busy} className="btn-primary mt-3 w-full">
          {busy ? <Loader2 size={17} className="animate-spin" /> : 'Применить'}
        </button>
      </Modal>
    </div>
  );
}
