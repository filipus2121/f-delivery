import React, { useMemo, useState } from 'react';
import {
  Users as UsersIcon, Plus, Search, ShieldCheck, ShieldOff, KeyRound, Loader2, Pencil, Trash2, Wallet,
} from 'lucide-react';
import { useApi, useToast } from '../../context';
import { PageHeader, Spinner, EmptyState, Modal } from '../../components/ui';
import { api, money, ROLE_LABEL } from '../../lib';
import type { Role, User } from '../../types';

const ROLE_BADGE: Record<string, string> = {
  customer: 'bg-sky-50 text-sky-700',
  courier: 'bg-violet-50 text-violet-700',
  company: 'bg-amber-50 text-amber-700',
  admin: 'bg-ink-900 text-white',
};

type Row = User & { balance: number };

export default function AdminUsers() {
  const { toast } = useToast();
  const { data: users, loading, reload } = useApi<Row[]>('/admin/users');
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<Row | null>(null);
  const [pwUser, setPwUser] = useState<Row | null>(null);
  const [adjustUser, setAdjustUser] = useState<Row | null>(null);

  const filtered = useMemo(() => {
    if (!users) return [];
    return users.filter((u) => {
      const okRole = roleFilter === 'all' || u.role === roleFilter;
      const okQ = !query || `${u.name} ${u.login} ${u.discord ?? ''}`.toLowerCase().includes(query.toLowerCase());
      return okRole && okQ;
    });
  }, [users, query, roleFilter]);

  const toggleBlock = async (u: Row) => {
    try {
      await api(`/admin/users/${u.id}`, { method: 'PATCH', json: { blocked: !u.blocked } });
      toast(u.blocked ? 'Пользователь разблокирован' : 'Пользователь заблокирован', 'success');
      reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const remove = async (u: Row) => {
    if (!confirm(`Удалить аккаунт «${u.name}» (@${u.login})? Действие необратимо.`)) return;
    try {
      await api(`/admin/users/${u.id}`, { method: 'DELETE' });
      toast('Аккаунт удалён', 'success');
      reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Админ-панель" subtitle="Управление пользователями" right={<button onClick={() => setCreateOpen(true)} className="btn-primary btn-sm !py-2"><Plus size={15} /> Создать</button>} />

      <div className="space-y-3 px-4">
        <div className="flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 shadow-card">
          <Search size={16} className="text-ink-300" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Имя, логин, Discord" className="w-full bg-transparent text-[14px]" />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {(['all', 'customer', 'courier', 'company', 'admin'] as const).map((r) => (
            <button key={r} onClick={() => setRoleFilter(r)} className={`chip !py-1.5 ${roleFilter === r ? 'chip-active' : 'chip-idle'}`}>
              {r === 'all' ? 'Все' : ROLE_LABEL[r]}
            </button>
          ))}
        </div>

        {loading ? (
          <Spinner />
        ) : !filtered.length ? (
          <EmptyState icon={<UsersIcon size={26} />} title="Пользователей не найдено" />
        ) : (
          <div className="space-y-2">
            {filtered.map((u) => (
              <div key={u.id} className={`card p-3.5 ${u.blocked ? 'opacity-60' : ''}`}>
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-sm font-extrabold text-white">
                    {u.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-[14px] font-bold">
                      {u.name}
                      {u.blocked && <span className="badge bg-red-50 text-red-600">заблокирован</span>}
                    </p>
                    <p className="truncate text-[11.5px] text-ink-500">@{u.login} {u.discord ? `· ${u.discord}` : ''}</p>
                  </div>
                  <span className={`badge ${ROLE_BADGE[u.role]}`}>{ROLE_LABEL[u.role]}</span>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-dashed border-ink-100 pt-2">
                  <span className="flex items-center gap-1 text-[12px] text-ink-500"><Wallet size={12} className="text-brand-500" /> {money(u.balance)}</span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setAdjustUser(u)} title="Баланс" className="rounded-lg p-1.5 text-ink-300 hover:bg-emerald-50 hover:text-emerald-600"><Wallet size={15} /></button>
                    <button onClick={() => setEditUser(u)} title="Редактировать" className="rounded-lg p-1.5 text-ink-300 hover:bg-ink-100 hover:text-ink-700"><Pencil size={15} /></button>
                    <button onClick={() => setPwUser(u)} title="Сбросить пароль" className="rounded-lg p-1.5 text-ink-300 hover:bg-amber-50 hover:text-amber-600"><KeyRound size={15} /></button>
                    <button onClick={() => toggleBlock(u)} title="Блокировка" className="rounded-lg p-1.5 text-ink-300 hover:bg-red-50 hover:text-red-500">
                      {u.blocked ? <ShieldCheck size={15} /> : <ShieldOff size={15} />}
                    </button>
                    <button onClick={() => remove(u)} title="Удалить" className="rounded-lg p-1.5 text-ink-300 hover:bg-red-50 hover:text-red-500"><Trash2 size={15} /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <CreateUserModal open={createOpen} onClose={() => setCreateOpen(false)} onSaved={() => { setCreateOpen(false); reload(); }} />
      <EditUserModal user={editUser} onClose={() => setEditUser(null)} onSaved={() => { setEditUser(null); reload(); }} />
      <ResetPasswordModal user={pwUser} onClose={() => setPwUser(null)} onSaved={() => setPwUser(null)} />
      <AdjustModal user={adjustUser} onClose={() => setAdjustUser(null)} onSaved={() => { setAdjustUser(null); reload(); }} />
    </div>
  );
}

function CreateUserModal({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [login, setLogin] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'customer' | 'courier' | 'company'>('customer');
  const [discord, setDiscord] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await api('/admin/users', { method: 'POST', json: { login, name, password, role, discord, phone } });
      toast('Аккаунт создан', 'success');
      setLogin(''); setName(''); setPassword(''); setDiscord(''); setPhone('');
      onSaved();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Новый пользователь">
      <div className="space-y-2.5">
        <div>
          <label className="label">Роль</label>
          <div className="grid grid-cols-3 gap-2">
            {(['customer', 'courier', 'company'] as const).map((r) => (
              <button key={r} onClick={() => setRole(r)} className={`rounded-xl border-2 py-2 text-[12.5px] font-semibold ${role === r ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-ink-100 text-ink-700'}`}>
                {ROLE_LABEL[r]}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label">Имя</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" maxLength={80} placeholder="Иван Иванов" />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="label">Логин</label>
            <input value={login} onChange={(e) => setLogin(e.target.value)} className="input" maxLength={32} autoCapitalize="none" />
          </div>
          <div>
            <label className="label">Пароль</label>
            <input value={password} onChange={(e) => setPassword(e.target.value)} className="input" maxLength={128} />
          </div>
          <div>
            <label className="label">Discord</label>
            <input value={discord} onChange={(e) => setDiscord(e.target.value)} className="input" maxLength={60} />
          </div>
          <div>
            <label className="label">Телефон</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" maxLength={30} />
          </div>
        </div>
        <button onClick={submit} disabled={busy} className="btn-primary w-full">
          {busy ? <Loader2 size={17} className="animate-spin" /> : 'Создать аккаунт'}
        </button>
      </div>
    </Modal>
  );
}

function EditUserModal({ user, onClose, onSaved }: { user: Row | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [discord, setDiscord] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<Role>('customer');
  const [busy, setBusy] = useState(false);

  React.useEffect(() => {
    if (user) { setName(user.name); setDiscord(user.discord ?? ''); setPhone(user.phone ?? ''); setRole(user.role); }
  }, [user]);

  const submit = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await api(`/admin/users/${user.id}`, { method: 'PATCH', json: { name, discord, phone, role } });
      toast('Данные обновлены', 'success');
      onSaved();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!user} onClose={onClose} title={`Редактировать @${user?.login ?? ''}`}>
      <div className="space-y-2.5">
        <div>
          <label className="label">Имя</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" />
        </div>
        <div>
          <label className="label">Роль</label>
          <select value={role} onChange={(e) => setRole(e.target.value as Role)} className="input">
            <option value="customer">Заказчик</option>
            <option value="courier">Курьер</option>
            <option value="company">Кампания</option>
            <option value="admin">Администратор</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="label">Discord</label>
            <input value={discord} onChange={(e) => setDiscord(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">Телефон</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" />
          </div>
        </div>
        <button onClick={submit} disabled={busy} className="btn-primary w-full">
          {busy ? <Loader2 size={17} className="animate-spin" /> : 'Сохранить'}
        </button>
      </div>
    </Modal>
  );
}

function ResetPasswordModal({ user, onClose, onSaved }: { user: Row | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await api(`/admin/users/${user.id}/reset-password`, { method: 'POST', json: { password } });
      toast('Пароль сброшен', 'success');
      setPassword('');
      onSaved();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!user} onClose={onClose} title={`Сброс пароля @${user?.login ?? ''}`}>
      <p className="text-[13px] text-ink-500">Задайте новый пароль. Пользователь получит уведомление. Сообщите ему пароль в Discord.</p>
      <input value={password} onChange={(e) => setPassword(e.target.value)} className="input mt-3" placeholder="Минимум 8 символов" />
      <button onClick={submit} disabled={busy || password.length < 8} className="btn-primary mt-3 w-full">
        {busy ? <Loader2 size={17} className="animate-spin" /> : 'Сбросить пароль'}
      </button>
    </Modal>
  );
}

function AdjustModal({ user, onClose, onSaved }: { user: Row | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [amount, setAmount] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!user) return;
    const v = parseInt(amount, 10);
    if (!Number.isInteger(v) || v === 0) return toast('Сумма не может быть 0', 'error');
    if (comment.trim().length < 3) return toast('Комментарий обязателен', 'error');
    setBusy(true);
    try {
      await api(`/admin/wallets/${user.id}/adjust`, { method: 'POST', json: { amount: v, comment: comment.trim() } });
      toast('Баланс скорректирован', 'success');
      setAmount(''); setComment('');
      onSaved();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!user} onClose={onClose} title={`Баланс @${user?.login ?? ''}`}>
      <p className="text-[13px] text-ink-500">Текущий баланс: <b className="text-ink-900">{money(user?.balance ?? 0)}</b></p>
      <label className="label mt-3">Изменение (отрицательное — списать)</label>
      <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d-]/g, ''))} className="input" placeholder="Например, 500 или -100" />
      <label className="label mt-2.5">Комментарий (обязательно)</label>
      <input value={comment} onChange={(e) => setComment(e.target.value)} className="input" placeholder="Причина корректировки — попадёт в аудит" maxLength={300} />
      <button onClick={submit} disabled={busy} className="btn-primary mt-3 w-full">
        {busy ? <Loader2 size={17} className="animate-spin" /> : 'Применить'}
      </button>
    </Modal>
  );
}
