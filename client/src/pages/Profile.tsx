import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LogOut, CreditCard, Bell, ShieldCheck, Save, Loader2, KeyRound, Smartphone,
  Download, Wallet as WalletIcon, UserRound, ChevronRight,
} from 'lucide-react';
import { useAuth, useNotif, useToast } from '../context';
import { PageHeader, Notice } from '../components/ui';
import { api, ROLE_LABEL, fmtDateTime } from '../lib';
import type { User } from '../types';

export default function Profile() {
  const { user, logout, refreshUser } = useAuth();
  const { toast } = useToast();
  const { enablePush } = useNotif();
  const nav = useNavigate();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [discord, setDiscord] = useState(user?.discord ?? '');
  const [card, setCard] = useState<Record<string, string>>({ BYN: '', USD: '', RUB: '' });
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (user?.cardDetails) setCard({ BYN: '', USD: '', RUB: '', ...user.cardDetails });
  }, [user]);

  if (!user) return null;

  const saveProfile = async () => {
    setBusy('profile');
    try {
      await api<User>('/auth/me', { method: 'PATCH', json: { name, phone, discord } });
      await refreshUser();
      toast('Профиль сохранён', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  };

  const saveCard = async () => {
    setBusy('card');
    try {
      await api<User>('/auth/me', { method: 'PATCH', json: { cardDetails: card } });
      await refreshUser();
      toast('Реквизиты сохранены', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  };

  const changePassword = async () => {
    if (newPassword.length < 8) return toast('Новый пароль минимум 8 символов', 'error');
    setBusy('pw');
    try {
      await api('/auth/me', { method: 'PATCH', json: { password: newPassword, currentPassword } });
      setCurrentPassword('');
      setNewPassword('');
      toast('Пароль изменён', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Профиль" />

      <div className="space-y-3 px-4">
        {/* Карточка пользователя */}
        <div className="card flex items-center gap-3.5 p-4">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-2xl font-extrabold text-white">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[17px] font-bold">{user.name}</p>
            <p className="text-[12.5px] text-ink-500">
              @{user.login} · {ROLE_LABEL[user.role]}
            </p>
          </div>
        </div>

        {/* Данные */}
        <div className="card p-4">
          <p className="text-[15px] font-bold">Личные данные</p>
          <label className="label mt-3">Имя</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" maxLength={80} />
          <label className="label mt-2.5">Телефон</label>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" maxLength={30} inputMode="tel" placeholder="+375 …" />
          <label className="label mt-2.5">Discord</label>
          <input value={discord} onChange={(e) => setDiscord(e.target.value)} className="input" maxLength={60} placeholder="username#0000" />
          <button onClick={saveProfile} disabled={busy === 'profile'} className="btn-primary btn-sm mt-3 w-full">
            {busy === 'profile' ? <Loader2 size={14} className="animate-spin" /> : <><Save size={14} /> Сохранить</>}
          </button>
        </div>

        {/* Реквизиты карты для курьера */}
        {user.role === 'courier' && (
          <div className="card p-4">
            <p className="flex items-center gap-1.5 text-[15px] font-bold">
              <CreditCard size={17} className="text-brand-500" /> Реквизиты карты
            </p>
            <p className="mt-0.5 text-[12px] text-ink-500">Обязательны для заказов с оплатой картой. Заказчик увидит их только после того, как вы примете заказ.</p>
            {(['BYN', 'USD', 'RUB'] as const).map((cur) => (
              <div key={cur} className="mt-2.5">
                <label className="label">{cur === 'USD' ? 'Карта в $' : cur === 'RUB' ? 'Карта в RUB' : 'Карта в BYN'}</label>
                <input
                  value={card[cur] ?? ''}
                  onChange={(e) => setCard((s) => ({ ...s, [cur]: e.target.value }))}
                  className="input font-mono text-[13px]"
                  placeholder="Номер карты или реквизиты"
                  maxLength={120}
                />
              </div>
            ))}
            <button onClick={saveCard} disabled={busy === 'card'} className="btn-primary btn-sm mt-3 w-full">
              {busy === 'card' ? <Loader2 size={14} className="animate-spin" /> : <><Save size={14} /> Сохранить реквизиты</>}
            </button>
          </div>
        )}

        {/* Смена пароля */}
        <div className="card p-4">
          <p className="flex items-center gap-1.5 text-[15px] font-bold">
            <KeyRound size={16} /> Смена пароля
          </p>
          <label className="label mt-3">Текущий пароль</label>
          <input value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} type="password" className="input" />
          <label className="label mt-2.5">Новый пароль</label>
          <input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} type="password" className="input" placeholder="Минимум 8 символов" />
          <button onClick={changePassword} disabled={busy === 'pw' || !currentPassword || !newPassword} className="btn-secondary btn-sm mt-3 w-full">
            {busy === 'pw' ? <Loader2 size={14} className="animate-spin" /> : 'Изменить пароль'}
          </button>
        </div>

        {/* Уведомления */}
        <div className="card divide-y divide-ink-100/70">
          <button onClick={enablePush} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600"><Bell size={17} /></span>
            <span className="flex-1">
              <span className="block text-[14.5px] font-semibold">Push-уведомления</span>
              <span className="block text-[12px] text-ink-500">Статусы заказов и деньги — даже когда приложение закрыто</span>
            </span>
            <ChevronRight size={16} className="text-ink-300" />
          </button>
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-600"><Smartphone size={17} /></span>
            <span className="flex-1">
              <span className="block text-[14.5px] font-semibold">Установить приложение</span>
              <span className="block text-[12px] text-ink-500">Меню браузера → «Добавить на главный экран». Это PWA.</span>
            </span>
            <Download size={16} className="text-ink-300" />
          </div>
        </div>

        {user.role !== 'admin' && (
          <button onClick={() => nav('/wallet')} className="card flex w-full items-center gap-3 p-4 text-left">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><WalletIcon size={17} /></span>
            <span className="flex-1">
              <span className="block text-[14.5px] font-semibold">Кошелёк FRP$</span>
              <span className="block text-[12px] text-ink-500">Баланс и история операций</span>
            </span>
            <ChevronRight size={16} className="text-ink-300" />
          </button>
        )}

        <Notice tone="gray" icon={<ShieldCheck size={16} className="text-emerald-600" />} title="Безопасность" text={`Аккаунт создан администратором · ${user.createdAt ? fmtDateTime(user.createdAt) : ''}. Самостоятельной регистрации нет.`} />

        <button onClick={logout} className="btn w-full rounded-xl border border-red-100 bg-red-50 py-3 text-red-600">
          <LogOut size={16} /> Выйти из аккаунта
        </button>

        <p className="pt-1 text-center text-[10.5px] text-ink-300">F.Доставка · для RP-проекта FRP · v1.0</p>
      </div>
    </div>
  );
}
