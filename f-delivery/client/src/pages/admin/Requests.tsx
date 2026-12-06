import React, { useMemo, useState } from 'react';
import { ArrowDownToLine, Plus, CheckCircle2, XCircle, Loader2, Hourglass, Coins, ExternalLink } from 'lucide-react';
import { useApi, useBus, useToast } from '../../context';
import { PageHeader, Spinner, EmptyState, Modal } from '../../components/ui';
import { api, fmtDateTime, money, ROLE_LABEL } from '../../lib';
import type { RequestRow } from '../../types';

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Ожидает', cls: 'bg-amber-50 text-amber-700' },
  approved: { label: 'Подтверждено', cls: 'bg-emerald-50 text-emerald-700' },
  done: { label: 'Выполнено', cls: 'bg-emerald-50 text-emerald-700' },
  rejected: { label: 'Отклонено', cls: 'bg-red-50 text-red-600' },
};

export default function AdminRequests() {
  const { toast } = useToast();
  const { data: topups, loading: l1, reload: r1 } = useApi<RequestRow[]>('/admin/topups');
  const { data: withdraws, loading: l2, reload: r2 } = useApi<RequestRow[]>('/admin/withdraws');
  const [tab, setTab] = useState<'topups' | 'withdraws'>('topups');
  const [reject, setReject] = useState<{ row: RequestRow; kind: 'topup' | 'withdraw' } | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');

  const pendingT = useMemo(() => (topups ?? []).filter((r) => r.status === 'pending').length, [topups]);
  const pendingW = useMemo(() => (withdraws ?? []).filter((r) => r.status === 'pending').length, [withdraws]);

  const act = async (kind: 'topup' | 'withdraw', row: RequestRow, action: 'approve' | 'done' | 'reject', rejectReason?: string) => {
    setBusy(row.id + action);
    try {
      if (kind === 'topup') {
        if (action === 'approve') await api(`/admin/topups/${row.id}/approve`, { method: 'POST' });
        else await api(`/admin/topups/${row.id}/reject`, { method: 'POST', json: { reason: rejectReason } });
      } else {
        if (action === 'done') await api(`/admin/withdraws/${row.id}/done`, { method: 'POST' });
        else await api(`/admin/withdraws/${row.id}/reject`, { method: 'POST', json: { reason: rejectReason } });
      }
      toast(
        action === 'reject' ? 'Запрос отклонён' : kind === 'topup' ? 'Пополнение подтверждено, баланс зачислен' : 'Вывод отмечен выполненным',
        'success',
      );
      setReject(null);
      setReason('');
      r1();
      r2();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  };

  const list = tab === 'topups' ? topups : withdraws;
  const loading = tab === 'topups' ? l1 : l2;

  return (
    <div className="pb-6">
      <PageHeader title="Запросы FRP$" subtitle="Пополнения и выводы через UnbelievaBot" />
      <div className="px-4">
        <div className="mb-3 flex gap-2 overflow-x-auto">
          <button onClick={() => setTab('topups')} className={`chip ${tab === 'topups' ? 'chip-active' : 'chip-idle'}`}>
            <Plus size={14} /> Пополнения {!!pendingT && <span className="rounded-full bg-brand-500 px-1.5 text-[10px] text-white">{pendingT}</span>}
          </button>
          <button onClick={() => setTab('withdraws')} className={`chip ${tab === 'withdraws' ? 'chip-active' : 'chip-idle'}`}>
            <ArrowDownToLine size={14} /> Выводы {!!pendingW && <span className="rounded-full bg-brand-500 px-1.5 text-[10px] text-white">{pendingW}</span>}
          </button>
        </div>

        <div className="mb-3 flex items-start gap-2 rounded-xl bg-blue-50 p-3 text-[11.5px] leading-relaxed text-blue-800">
          <Coins size={15} className="mt-0.5 shrink-0" />
          <p>
            {tab === 'topups'
              ? 'Сначала вручную снимите FRP$ у заказчика в UnbelievaBot, затем подтвердите запрос — баланс зачислится в приложении.'
              : 'Сначала вручную начислите FRP$ пользователю в UnbelievaBot, затем отметьте «Выполнено» — сумма спишется с кошелька в приложении.'}
          </p>
        </div>

        {loading ? (
          <Spinner />
        ) : !list?.length ? (
          <EmptyState icon={<Hourglass size={26} />} title="Запросов нет" />
        ) : (
          <div className="space-y-2">
            {list.map((r) => {
              const st = STATUS[r.status] ?? STATUS.pending;
              const canAct = r.status === 'pending';
              return (
                <div key={r.id} className="card p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[16px] font-extrabold">{money(r.amount)}</p>
                      <p className="text-[12px] text-ink-500">
                        {r.user?.name} · @{r.user?.login}
                        {r.user?.role && <span className="ml-1 text-ink-300">({ROLE_LABEL[r.user.role as keyof typeof ROLE_LABEL]})</span>}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[11.5px] text-violet-600">
                        <ExternalLink size={11} /> Discord: {r.discord}
                      </p>
                    </div>
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                  </div>
                  <p className="mt-1 text-[10.5px] text-ink-300">{fmtDateTime(r.createdAt)}{r.reason ? ` · ${r.reason}` : ''}</p>
                  {canAct && (
                    <div className="mt-2.5 flex gap-2">
                      <button
                        onClick={() => act(tab === 'topups' ? 'topup' : 'withdraw', r, tab === 'topups' ? 'approve' : 'done')}
                        disabled={!!busy}
                        className="btn flex-1 bg-emerald-600 py-2.5 text-[13px] text-white"
                      >
                        {busy === r.id + (tab === 'topups' ? 'approve' : 'done') ? <Loader2 size={15} className="animate-spin" /> : <><CheckCircle2 size={15} /> {tab === 'topups' ? 'Подтвердить' : 'Выполнено'}</>}
                      </button>
                      <button
                        onClick={() => setReject({ row: r, kind: tab === 'topups' ? 'topup' : 'withdraw' })}
                        disabled={!!busy}
                        className="btn btn-sm flex-1 bg-red-50 py-2.5 text-[13px] text-red-600"
                      >
                        <XCircle size={15} /> Отклонить
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal open={!!reject} onClose={() => setReject(null)} title="Отклонить запрос">
        <p className="text-[13px] text-ink-500">
          {reject?.kind === 'withdraw' ? 'Зарезервированные средства вернутся на кошелёк пользователя.' : 'Пользователь получит уведомление с причиной.'}
        </p>
        <input value={reason} onChange={(e) => setReason(e.target.value)} className="input mt-3" placeholder="Причина отклонения" maxLength={300} />
        <button
          onClick={() => reject && act(reject.kind, reject.row, 'reject', reason)}
          disabled={!reason.trim() || !!busy}
          className="btn mt-3 w-full bg-red-500 py-3 text-white"
        >
          {busy ? <Loader2 size={17} className="animate-spin" /> : 'Отклонить'}
        </button>
      </Modal>
    </div>
  );
}
