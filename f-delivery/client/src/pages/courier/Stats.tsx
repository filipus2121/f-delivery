import React from 'react';
import { Bike, Banknote, CreditCard, Wallet, TrendingUp, CalendarDays, Sun } from 'lucide-react';
import { useApi, useBus } from '../../context';
import { PageHeader, Spinner } from '../../components/ui';
import { money, plural } from '../../lib';

type Period = { count: number; cash: number; card: number; frp: number; earned: number };
type Stats = { today: Period; week: Period; all: Period };

function Card({ title, icon, data, accent }: { title: string; icon: React.ReactNode; data: Period; accent: string }) {
  return (
    <div className="card overflow-hidden">
      <div className={`flex items-center gap-2 px-4 pt-3.5 text-[13px] font-bold ${accent}`}>
        {icon} {title}
      </div>
      <p className="px-4 pt-1 text-[28px] font-extrabold leading-none">{money(data.earned)}</p>
      <p className="px-4 pt-1 text-[11.5px] text-ink-500">заработок всего</p>
      <div className="mt-3 grid grid-cols-3 divide-x divide-ink-100 border-t border-ink-100 text-center">
        <div className="p-2.5">
          <p className="text-[15px] font-bold">{data.count}</p>
          <p className="text-[10px] text-ink-500">{plural(data.count, 'доставка', 'доставки', 'доставок')}</p>
        </div>
        <div className="p-2.5">
          <p className="text-[15px] font-bold">{data.frp}</p>
          <p className="text-[10px] text-ink-500">FRP$ начислено</p>
        </div>
        <div className="p-2.5">
          <p className="text-[15px] font-bold">{new Intl.NumberFormat('ru-RU').format(data.cash + data.card)}</p>
          <p className="text-[10px] text-ink-500">BYN на руки</p>
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-ink-100 bg-ink-100/40 px-4 py-2 text-[11px] text-ink-500">
        <span className="flex items-center gap-1"><Banknote size={11} /> Наличные: {new Intl.NumberFormat('ru-RU').format(data.cash)} BYN</span>
        <span className="flex items-center gap-1"><CreditCard size={11} /> Карта: {new Intl.NumberFormat('ru-RU').format(data.card)} BYN</span>
      </div>
    </div>
  );
}

export default function CourierStats() {
  const { data, loading, reload } = useApi<Stats>('/stats/courier');
  useBus('order:update', () => reload());
  useBus('wallet:update', () => reload());

  return (
    <div className="pb-6">
      <PageHeader title="Статистика" subtitle="Ваши доставки и заработок" />
      <div className="space-y-3 px-4 pt-1">
        {loading || !data ? (
          <Spinner label="Считаем доставки..." />
        ) : (
          <>
            <Card title="Сегодня" icon={<Sun size={14} />} data={data.today} accent="text-brand-500" />
            <Card title="За 7 дней" icon={<CalendarDays size={14} />} data={data.week} accent="text-violet-600" />
            <Card title="За всё время" icon={<TrendingUp size={14} />} data={data.all} accent="text-emerald-600" />
            <div className="card p-4 text-[12.5px] leading-relaxed text-ink-500">
              <p className="flex items-center gap-1.5 font-semibold text-ink-900"><Bike size={14} className="text-brand-500" /> Как считается заработок</p>
              <p className="mt-1">FRP$-заказы: вам начисляется <b className="text-ink-900">40%</b> от суммы заказа на кошелёк. Наличные и карта: <b className="text-ink-900">100% суммы</b> остаётся у вас на руки — внутренних начислений нет.</p>
              <p className="mt-1 flex items-center gap-1"><Wallet size={12} /> Вывод FRP$ — через запрос в кошельке.</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
