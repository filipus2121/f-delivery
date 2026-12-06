import React, { useMemo, useState } from 'react';
import { Wallet as WalletIcon, Plus, ArrowDownToLine, ArrowUpRight, ArrowDownLeft, Loader2, History, Hourglass, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import { useApi, useAuth, useBus, useToast } from '../context';
import { PageHeader, Modal, EmptyState, Notice } from '../components/ui';
import { api, fmtDateTime, money } from '../lib';
import type { RequestRow, WalletTx } from '../types';

type Data = { balance: number; transactions: WalletTx[]; topups: RequestRow[]; withdraws: RequestRow[] };

const TYPE_LABEL: Record<string, string> = {
  order_payment: 'Оплата заказа',
  order_income: 'Начисление за заказ',
  order_refund: 'Возврат за заказ',
  topup: 'Пополнение',
  withdraw: 'Вывод средств',
  admin_adjust: 'Корректировка админом',
};

const REQ_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'На проверке', cls: 'bg-amber-50 text-amber-700' },
  approved: { label: 'Подтверждено', cls: 'bg-emerald-50 text-emerald-700' },
  done: { label: 'Выполнено', cls: 'bg-emerald-50 text-emerald-700' },
  rejected: { label: 'Отклонено', cls: 'bg-red-50 text-red-600' },
};

export default function WalletPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { data, loading, reload } = useApi<Data>('/wallet');
  const [topupOpen, setTopupOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [discord, setDiscord] = useState(user?.discord ?? '');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'tx' | 'requests'>('tx');

  useBus('wallet:update', () => reload());

  const canTopup = user?.role === 'customer' || user?.role === 'company';
  const canWithdraw = user?.role === 'courier' || user?.role === 'company';
  const requests = useMemo(() => {
    if (!data) return [];
    const t = data.topups.map((r) => ({ ...r, kind: 'topup' as const }));
    const w = data.withdraws.map((r) => ({ ...r, kind: 'withdraw' as const }));
    return [...t, ...w].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [data]);

  const submitTopup = async () => {
    const v = parseInt(amount, 10);
    if (!Number.isInteger(v) || v <= 0) return toast('Введите целую сумму больше 0', 'error');
    setBusy(true);
    try {
      await api('/wallet/topup', { method: 'POST', json: { amount: v, discord } });
      toast('Запрос отправлен администратору', 'success');
      setTopupOpen(false);
      setAmount('');
      reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitWithdraw = async () => {
    const v = parseInt(amount, 10);
    if (!Number.isInteger(v) || v <= 0) return toast('Введите целую сумму больше 0', 'error');
    if (data && v > data.balance) return toast('Сумма больше баланса', 'error');
    setBusy(true);
    try {
      await api('/wallet/withdraw', { method: 'POST', json: { amount: v, discord } });
      toast('Запрос на вывод отправлен', 'success');
      setWithdrawOpen(false);
      setAmount('');
      reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Кошелёк FRP$" right={<button onClick={reload} className="rounded-full bg-white p-2.5 shadow-card"><RefreshCw size={17} /></button>} />

      <div className="space-y-3 px-4">
        {/* Баланс */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-ink-900 via-[#2A2A31] to-ink-900 p-5 text-white shadow-lg">
          <div className="absolute -right-6 -top-8 h-32 w-32 rounded-full bg-brand-500/25 blur-2xl" />
          <p className="flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-widest text-white/50">
            <WalletIcon size={13} /> Баланс
          </p>
          <p className="mt-1.5 text-[34px] font-extrabold leading-none">
            {loading ? '—' : new Intl.NumberFormat('ru-RU').format(data?.balance ?? 0)} <span className="text-[17px] font-bold text-white/60">FRP$</span>
          </p>
          <p className="mt-1 text-[11.5px] text-white/40">Внутренняя валюта Discord-проекта FRP · UnbelievaBot</p>

          <div className="mt-4 flex gap-2">
            {canTopup && (
              <button onClick={() => setTopupOpen(true)} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-500 py-2.5 text-[13.5px] font-bold active:scale-[.98] transition">
                <Plus size={15} /> Пополнить
              </button>
            )}
            {canWithdraw && (
              <button onClick={() => setWithdrawOpen(true)} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 text-[13.5px] font-bold backdrop-blur active:scale-[.98] transition">
                <ArrowDownToLine size={15} /> Вывести
              </button>
            )}
          </div>
        </div>

        {(canTopup || canWithdraw) && (
          <Notice
            tone="blue"
            title="Как пополнить и вывести"
            text={
              canTopup
                ? 'Создайте запрос → администратор снимет FRP$ в UnbelievaBot → баланс пополнится. Вывод — наоборот: админ начислит деньги в боте, сумма спишется здесь.'
                : 'Создайте запрос на вывод → администратор начислит FRP$ в UnbelievaBot → сумма спишется с кошелька. При отклонении вернётся.'
            }
          />
        )}

        {/* Табы */}
        <div className="flex gap-2">
          <button onClick={() => setTab('tx')} className={`chip ${tab === 'tx' ? 'chip-active' : 'chip-idle'}`}>
            <History size={14} /> Операции
          </button>
          <button onClick={() => setTab('requests')} className={`chip ${tab === 'requests' ? 'chip-active' : 'chip-idle'}`}>
            <Hourglass size={14} /> Запросы {!!requests.filter((r) => r.status === 'pending').length && `(${requests.filter((r) => r.status === 'pending').length})`}
          </button>
        </div>

        {tab === 'tx' ? (
          !data?.transactions.length ? (
            <EmptyState icon={<History size={26} />} title="Операций пока нет" />
          ) : (
            <div className="card divide-y divide-ink-100/70">
              {data.transactions.map((t) => (
                <div key={t.id} className="flex items-center gap-3 p-3.5">
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${
                      t.amount >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'
                    }`}
                  >
                    {t.amount >= 0 ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold">{TYPE_LABEL[t.type] ?? t.type}</p>
                    <p className="truncate text-[11.5px] text-ink-500">{t.comment || fmtDateTime(t.createdAt)}</p>
                    {t.comment && <p className="text-[10.5px] text-ink-300">{fmtDateTime(t.createdAt)}</p>}
                  </div>
                  <div className="text-right">
                    <p className={`text-[14px] font-bold ${t.amount >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                      {t.amount > 0 ? '+' : ''}
                      {t.amount === 0 ? '0' : new Intl.NumberFormat('ru-RU').format(t.amount)}
                    </p>
                    <p className="text-[10.5px] text-ink-300">→ {new Intl.NumberFormat('ru-RU').format(t.balanceAfter)}</p>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : !requests.length ? (
          <EmptyState icon={<Hourglass size={26} />} title="Запросов нет" text="Запросы на пополнение и вывод появятся здесь со статусами." />
        ) : (
          <div className="space-y-2">
            {requests.map((r) => {
              const st = REQ_STATUS[r.status] ?? REQ_STATUS.pending;
              return (
                <div key={r.id} className="card flex items-center gap-3 p-3.5">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${r.kind === 'topup' ? 'bg-blue-50 text-blue-600' : 'bg-violet-50 text-violet-600'}`}>
                    {r.kind === 'topup' ? <Plus size={16} /> : <ArrowDownToLine size={16} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold">
                      {r.kind === 'topup' ? 'Пополнение' : 'Вывод'} · {money(r.amount)}
                    </p>
                    <p className="text-[11.5px] text-ink-500">
                      {fmtDateTime(r.createdAt)} · Discord: {r.discord}
                    </p>
                    {r.reason && <p className="text-[11.5px] text-red-500">Причина: {r.reason}</p>}
                  </div>
                  <span className={`badge ${st.cls}`}>{st.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Модалка пополнения */}
      <Modal open={topupOpen} onClose={() => setTopupOpen(false)} title="Запрос на пополнение">
        <div className="rounded-xl bg-ink-100/60 p-3 text-[12.5px] leading-relaxed text-ink-700">
          1. Переведите FRP$ администратору в Discord-бот <b>UnbelievaBot</b>.<br />
          2. Создайте запрос и укажите Discord-ник.<br />
          3. Админ подтвердит — баланс пополнится здесь.
        </div>
        <label className="label mt-3">Сумма, FRP$ (целое число)</label>
        <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="Например, 500" className="input" />
        <label className="label mt-3">Ваш Discord-ник</label>
        <input value={discord} onChange={(e) => setDiscord(e.target.value)} placeholder="username#0000" className="input" maxLength={60} />
        <button onClick={submitTopup} disabled={busy || !discord} className="btn-primary mt-4 w-full">
          {busy ? <Loader2 size={17} className="animate-spin" /> : 'Отправить запрос'}
        </button>
      </Modal>

      {/* Модалка вывода */}
      <Modal open={withdrawOpen} onClose={() => setWithdrawOpen(false)} title="Запрос на вывод">
        <div className="rounded-xl bg-ink-100/60 p-3 text-[12.5px] leading-relaxed text-ink-700">
          Сумма резервируется на кошельке сразу. Администратор начислит FRP$ в <b>UnbelievaBot</b> и подтвердит вывод. При отклонении деньги вернутся.
        </div>
        <p className="mt-3 text-[12.5px] text-ink-500">Доступно: <b className="text-ink-900">{money(data?.balance ?? 0)}</b></p>
        <label className="label mt-2">Сумма, FRP$ (целое число)</label>
        <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="Например, 300" className="input" />
        <label className="label mt-3">Ваш Discord-ник</label>
        <input value={discord} onChange={(e) => setDiscord(e.target.value)} placeholder="username#0000" className="input" maxLength={60} />
        <button onClick={submitWithdraw} disabled={busy || !discord} className="btn-primary mt-4 w-full">
          {busy ? <Loader2 size={17} className="animate-spin" /> : 'Запросить вывод'}
        </button>
      </Modal>
    </div>
  );
}
