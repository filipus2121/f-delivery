import React from 'react';
import { Banknote, TrendingUp, Wallet, Store as StoreIcon, ShoppingBag, Sun } from 'lucide-react';
import { useApi, useBus } from '../../context';
import { PageHeader, Spinner } from '../../components/ui';
import { emojiOf, money, plural } from '../../lib';

type Stats = {
  ordersTotal: number;
  deliveredTotal: number;
  revenueAll: number;
  revenueToday: number;
  frpIncome: number;
  byStore: { id: string; name: string; logo: string; orders: number; revenue: number; frpIncome: number }[];
};

export default function CompanyStats() {
  const { data, loading, reload } = useApi<Stats>('/stats/company');
  useBus('order:update', () => reload());

  return (
    <div className="pb-6">
      <PageHeader title="Статистика продаж" />
      <div className="space-y-3 px-4 pt-1">
        {loading || !data ? (
          <Spinner label="Считаем продажи..." />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="card p-4">
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-500"><ShoppingBag size={13} /> Заказы</p>
                <p className="mt-1 text-[24px] font-extrabold leading-none">{data.ordersTotal}</p>
                <p className="mt-1 text-[10.5px] text-ink-300">доставлено: {data.deliveredTotal}</p>
              </div>
              <div className="card p-4">
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-500"><Sun size={13} className="text-amber-500" /> Сегодня</p>
                <p className="mt-1 text-[24px] font-extrabold leading-none">{new Intl.NumberFormat('ru-RU').format(data.revenueToday)}</p>
                <p className="mt-1 text-[10.5px] text-ink-300">FRP$ оборот</p>
              </div>
              <div className="card p-4">
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-500"><TrendingUp size={13} className="text-violet-600" /> Оборот всего</p>
                <p className="mt-1 text-[24px] font-extrabold leading-none">{new Intl.NumberFormat('ru-RU').format(data.revenueAll)}</p>
                <p className="mt-1 text-[10.5px] text-ink-300">FRP$ + наличные/карта</p>
              </div>
              <div className="card p-4">
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-500"><Wallet size={13} className="text-emerald-600" /> Начислено 60%</p>
                <p className="mt-1 text-[24px] font-extrabold leading-none">{new Intl.NumberFormat('ru-RU').format(data.frpIncome)}</p>
                <p className="mt-1 text-[10.5px] text-ink-300">FRP$ на кошелёк</p>
              </div>
            </div>

            <p className="px-1 text-[11.5px] leading-relaxed text-ink-500">
              <Banknote size={11} className="mr-1 inline" /> В заказах с оплатой наличными и картой вся сумма идёт курьеру — кампания получает деньги напрямую от курьера по внутренним правилам. 60/40 действует только для FRP$-заказов.
            </p>

            <div>
              <h3 className="mb-2 mt-1 flex items-center gap-1.5 text-[16px] font-bold"><StoreIcon size={16} /> По магазинам</h3>
              <div className="space-y-2">
                {data.byStore.map((s) => (
                  <div key={s.id} className="card flex items-center gap-3 p-3.5">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-xl">{emojiOf(s.logo)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold">{s.name}</p>
                      <p className="text-[11.5px] text-ink-500">
                        {s.orders} {plural(s.orders, 'заказ', 'заказа', 'заказов')} · {money(s.frpIncome)} начислено
                      </p>
                    </div>
                    <span className="text-[14px] font-extrabold">{new Intl.NumberFormat('ru-RU').format(s.revenue)}</span>
                  </div>
                ))}
                {!data.byStore.length && <p className="text-center text-sm text-ink-300">Магазинов пока нет</p>}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
