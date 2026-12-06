import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Home, ReceiptText, Wallet, UserRound, Bike, BarChart3, Store, ShieldCheck, Inbox, Users, Coins, Bell,
} from 'lucide-react';
import { useAuth, useNotif } from '../context';
import type { Role } from '../types';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
}

const NAVS: Record<Role, NavItem[]> = {
  customer: [
    { to: '/', label: 'Главная', icon: <Home size={21} /> },
    { to: '/orders', label: 'Заказы', icon: <ReceiptText size={21} /> },
    { to: '/wallet', label: 'Кошелёк', icon: <Wallet size={21} /> },
    { to: '/profile', label: 'Профиль', icon: <UserRound size={21} /> },
  ],
  courier: [
    { to: '/courier', label: 'Лента', icon: <Bike size={21} /> },
    { to: '/courier/orders', label: 'Заказы', icon: <ReceiptText size={21} /> },
    { to: '/courier/stats', label: 'Статистика', icon: <BarChart3 size={21} /> },
    { to: '/wallet', label: 'Кошелёк', icon: <Wallet size={21} /> },
    { to: '/profile', label: 'Профиль', icon: <UserRound size={21} /> },
  ],
  company: [
    { to: '/company/orders', label: 'Заказы', icon: <Inbox size={21} /> },
    { to: '/company/stores', label: 'Магазины', icon: <Store size={21} /> },
    { to: '/company/stats', label: 'Статистика', icon: <BarChart3 size={21} /> },
    { to: '/wallet', label: 'Кошелёк', icon: <Wallet size={21} /> },
    { to: '/profile', label: 'Профиль', icon: <UserRound size={21} /> },
  ],
  admin: [
    { to: '/admin', label: 'Пользователи', icon: <Users size={21} /> },
    { to: '/admin/requests', label: 'Запросы', icon: <Coins size={21} /> },
    { to: '/admin/orders', label: 'Заказы', icon: <ReceiptText size={21} /> },
    { to: '/admin/wallets', label: 'Финансы', icon: <ShieldCheck size={21} /> },
  ],
};

export function BottomNav() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { unread } = useNotif();
  if (!user) return null;
  // На корзине и оформлении заказа нижняя панель скрыта — там своя кнопка действия
  if (['/cart', '/checkout'].includes(pathname)) return null;
  const items = NAVS[user.role];

  const isActive = (to: string) => {
    if (to === '/') return pathname === '/';
    return pathname === to || pathname.startsWith(to + '/');
  };

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-100/70 bg-white/95 backdrop-blur-md safe-nav">
      <div className="mx-auto flex max-w-2xl items-stretch justify-around px-1 pb-[env(safe-area-inset-bottom)]">
        {items.map((it) => {
          const active = isActive(it.to);
          return (
            <Link
              key={it.to}
              to={it.to}
              className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[10.5px] font-medium transition-colors ${
                active ? 'text-brand-500' : 'text-ink-500 hover:text-ink-700'
              }`}
            >
              <span className={`grid place-items-center rounded-xl px-3 py-0.5 ${active ? 'bg-brand-50' : ''}`}>{it.icon}</span>
              {it.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function BellButton() {
  const { unread } = useNotif();
  return (
    <Link to="/notifications" className="relative rounded-full bg-white p-2.5 shadow-card active:scale-95 transition-transform">
      <Bell size={19} />
      {unread > 0 && (
        <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Link>
  );
}

/** Плавающая кнопка «наверх»/экшена — не используется, оставлено для расширения */
export function FloatingAction({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className="fixed bottom-[88px] right-4 z-40 grid h-14 w-14 place-items-center rounded-2xl bg-brand-500 text-white shadow-float active:scale-95 transition"
    >
      {children}
    </button>
  );
}
