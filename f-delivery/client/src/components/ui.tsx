import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, Star, Clock, Bike, MapPin, Wallet, Loader2, ChevronRight, Package,
  BadgeCheck, AlertCircle, X,
} from 'lucide-react';
import { deliveryFeeStyle, emojiOf, isImage, money, statusInfo } from '../lib';
import type { Order } from '../types';

// ─────────── Логотип ───────────
export function Logo({ size = 36, withText = true }: { size?: number; withText?: boolean }) {
  return (
    <div className="flex items-center gap-2 select-none">
      <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden>
        <defs>
          <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FF6A4D" />
            <stop offset="1" stopColor="#EE2E12" />
          </linearGradient>
        </defs>
        <rect width="512" height="512" rx="112" fill="url(#lg)" />
        <path d="M196 148h136v44H244v58h72v44h-72v114h-48z" fill="#fff" />
        <circle cx="264" cy="122" r="26" fill="#fff" />
      </svg>
      {withText && (
        <span className="text-[19px] font-extrabold tracking-tight leading-none">
          F<span className="text-brand-500">.</span>Доставка
        </span>
      )}
    </div>
  );
}

// ─────────── Шапка экрана ───────────
export function PageHeader({ title, back, right, subtitle }: { title: string; back?: boolean | string; right?: React.ReactNode; subtitle?: string }) {
  return (
    <div className="sticky top-0 z-30 bg-[#F5F5F7]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-2xl items-center gap-2 px-3 py-3">
        {back && (
          <Link to={back === true ? '#' : String(back)} onClick={() => back === true && history.back()} className="rounded-full p-2 hover:bg-white active:bg-white">
            <ArrowLeft size={22} />
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[20px] font-bold leading-tight">{title}</h1>
          {subtitle && <p className="truncate text-[13px] text-ink-500">{subtitle}</p>}
        </div>
        {right}
      </div>
    </div>
  );
}

// ─────────── Плашка «магазин закрыт» и т.п. ───────────
export function Notice({ icon, title, text, tone = 'gray' }: { icon?: React.ReactNode; title: string; text?: string; tone?: 'gray' | 'red' | 'green' | 'amber' | 'blue' }) {
  const tones: Record<string, string> = {
    gray: 'bg-white text-ink-700',
    red: 'bg-red-50 text-red-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-800',
    blue: 'bg-blue-50 text-blue-800',
  };
  return (
    <div className={`flex items-start gap-3 rounded-2xl px-4 py-3 ${tones[tone]}`}>
      {icon && <div className="mt-0.5 shrink-0">{icon}</div>}
      <div>
        <p className="text-sm font-semibold">{title}</p>
        {text && <p className="mt-0.5 text-[13px] opacity-80">{text}</p>}
      </div>
    </div>
  );
}

// ─────────── Скелетоны и спиннеры ───────────
export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-ink-500">
      <Loader2 className="animate-spin text-brand-500" size={28} />
      {label && <p className="text-sm">{label}</p>}
    </div>
  );
}

export function SkeletonCard() {
  return <div className="card h-[104px] animate-pulse bg-white/60" />;
}

export function EmptyState({ icon, title, text, action }: { icon?: React.ReactNode; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-3xl bg-white text-brand-500 shadow-card">{icon ?? <Package size={28} />}</div>
      <p className="text-[17px] font-bold">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-ink-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ─────────── Бейдж статуса заказа ───────────
export function StatusBadge({ status, size = 'md' }: { status: string; size?: 'sm' | 'md' }) {
  const s = statusInfo(status);
  return (
    <span className={`badge ${s.bg} ${s.color} ${size === 'sm' ? '!text-[10px]' : ''}`}>
      <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

// ─────────── Цена доставки с цветовым кодом ───────────
export function DeliveryFee({ current, base, size = 'md' }: { current: number; base: number; size?: 'sm' | 'md' }) {
  const st = deliveryFeeStyle(current, base);
  return (
    <span className={`inline-flex items-center gap-1 font-medium ${st.className} ${size === 'sm' ? 'text-[12px]' : 'text-[13px]'}`} title={`Доставка: ${st.hint} (обычная — ${base})`}>
      <Bike size={size === 'sm' ? 13 : 14} />
      {current === 0 ? 'Бесплатно' : money(current, 'FRP')}
    </span>
  );
}

// ─────────── Карточка магазина (как в Яндекс Еде) ───────────
export function StoreCard({ store }: { store: { id: string; name: string; logo: string; cover?: string; category?: string; rating: number; deliveryMinutes: number; deliveryFee: number; deliveryFeeBase: number; open: boolean } }) {
  return (
    <Link to={`/store/${store.id}`} className="card group block overflow-hidden transition-transform active:scale-[.99]">
      <div className="relative h-28 overflow-hidden">
        {isImage(store.cover) ? (
          <img src={store.cover} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-100 via-orange-50 to-amber-100">
            <span className="text-5xl drop-shadow-sm">{emojiOf(store.logo)}</span>
          </div>
        )}
        {!store.open && (
          <div className="absolute inset-0 grid place-items-center bg-white/70 backdrop-blur-[1px]">
            <span className="rounded-full bg-ink-900 px-3 py-1 text-xs font-semibold text-white">Закрыто</span>
          </div>
        )}
        {store.category && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-ink-700 backdrop-blur">
            {store.category}
          </span>
        )}
      </div>
      <div className="p-3.5">
        <div className="flex items-start justify-between gap-2">
          <p className="truncate text-[15px] font-bold">{store.name}</p>
          <span className="flex shrink-0 items-center gap-0.5 rounded-lg bg-emerald-50 px-1.5 py-0.5 text-[12px] font-bold text-emerald-700">
            <Star size={11} fill="currentColor" /> {store.rating.toFixed(1)}
          </span>
        </div>
        <div className="mt-1 flex items-center gap-3 text-[12.5px] text-ink-500">
          <span className="flex items-center gap-1">
            <Clock size={13} /> {store.deliveryMinutes} мин
          </span>
          <DeliveryFee current={store.deliveryFee} base={store.deliveryFeeBase} size="sm" />
        </div>
      </div>
    </Link>
  );
}

// ─────────── Карточка заказа ───────────
export function OrderCard({ order, href }: { order: Order; href?: string }) {
  return (
    <Link to={href ?? `#`} className="card flex items-center gap-3 p-3.5 transition-transform active:scale-[.99]">
      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-2xl">{emojiOf(order.store.logo)}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[14.5px] font-semibold">{order.store.name}</p>
          <StatusBadge status={order.status} size="sm" />
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-[12.5px] text-ink-500">
          <span>
            №{order.number} · {order.items.reduce((s, i) => s + i.qty, 0)} тов.
          </span>
          <span className="font-semibold text-ink-900">{money(order.total, order.currency)}</span>
        </div>
      </div>
      <ChevronRight size={16} className="shrink-0 text-ink-300" />
    </Link>
  );
}

// ─────────── Шаги статуса (прогресс доставки) ───────────
export function StatusTimeline({ order, compact }: { order: Order; compact?: boolean }) {
  const current = order.status;
  const steps = [
    { key: 'created', label: 'Принят' },
    { key: 'preparing', label: 'Готовится' },
    { key: 'searching', label: 'Ищет курьера' },
    { key: 'courier_accepted', label: 'Курьер принял' },
    { key: 'delivering', label: 'В пути' },
    { key: 'delivered', label: 'Доставлен' },
  ];
  const orderIndex: Record<string, number> = {
    created: 0, accepted: 0, preparing: 1, ready: 2, searching: 2, courier_accepted: 3, awaiting_payment: 3, delivering: 4, delivered: 5,
  };
  const idx = orderIndex[current] ?? 0;
  const cancelled = current === 'cancelled';
  return (
    <div className={compact ? '' : 'card p-4'}>
      {!compact && (
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[15px] font-bold">Статус заказа</p>
          <StatusBadge status={current} />
        </div>
      )}
      <div className="relative flex items-start justify-between">
        <div className="absolute left-3 right-3 top-[7px] h-[3px] rounded bg-ink-100" />
        <div
          className={`absolute left-3 top-[7px] h-[3px] rounded transition-all duration-500 ${cancelled ? 'bg-red-400' : 'bg-brand-500'}`}
          style={{ width: cancelled ? '0%' : `${Math.max(0, Math.min(100, (idx / 5) * (100 - (12 / Math.max(1, 0)) * 0)))}%`, right: 'auto', maxWidth: 'calc(100% - 24px)' }}
        />
        {steps.map((s, i) => {
          const done = i <= idx && !cancelled;
          return (
            <div key={s.key} className="relative z-10 flex w-12 flex-col items-center gap-1.5">
              <span className={`grid h-[17px] w-[17px] place-items-center rounded-full border-[3px] transition-colors ${done ? 'border-brand-500 bg-brand-500' : 'border-ink-100 bg-white'}`}>
                {done && <BadgeCheck size={9} className="text-white" />}
              </span>
              <span className={`text-center text-[9.5px] leading-tight ${done ? 'font-semibold text-ink-900' : 'text-ink-300'}`}>{s.label}</span>
            </div>
          );
        })}
      </div>
      {cancelled && (
        <div className="mt-3 flex items-center gap-1.5 text-[12.5px] text-red-600">
          <AlertCircle size={14} /> Заказ отменён{order.cancelReason ? `: ${order.cancelReason}` : ''}
        </div>
      )}
      {current === 'searching' && order.events.length > 0 && (
        <p className="mt-3 text-[12px] text-ink-500">Если курьер не найдётся за 10 минут — заказ отменится автоматически с возвратом средств.</p>
      )}
    </div>
  );
}

// ─────────── Плавающая кнопка/панель корзины ───────────
export function CartBar({ count, total, currency = 'FRP', label, to }: { count: number; total: number; currency?: string; label: string; to: string }) {
  if (count === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-[72px] z-40 px-3 pb-[env(safe-area-inset-bottom)]">
      <Link to={to} className="mx-auto flex max-w-2xl items-center justify-between rounded-2xl bg-brand-500 px-5 py-3.5 text-white shadow-float active:scale-[.99] transition-transform">
        <span className="text-[15px] font-bold">{label}</span>
        <span className="flex items-center gap-2 text-[15px] font-bold">
          {count} · {money(total, currency)} <ChevronRight size={18} />
        </span>
      </Link>
    </div>
  );
}

// ─────────── Строка с иконкой ───────────
export function IconRow({ icon, title, text, onClick, right }: { icon: React.ReactNode; title: string; text?: string; onClick?: () => void; right?: React.ReactNode }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-ink-100/50 active:bg-ink-100/50">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-semibold">{title}</span>
        {text && <span className="block truncate text-[12.5px] text-ink-500">{text}</span>}
      </span>
      {right ?? <ChevronRight size={16} className="shrink-0 text-ink-300" />}
    </button>
  );
}

// ─────────── Модалка ───────────
export function Modal({ open, onClose, title, children, maxW = 'max-w-md' }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; maxW?: string }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div className={`animate-slideUp w-full ${maxW} rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[17px] font-bold">{title}</h3>
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-ink-100">
            <X size={18} />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

// ─────────── Строка адреса ───────────
export function AddressLine({ address, small }: { address: string; small?: boolean }) {
  return (
    <p className={`flex items-start gap-1.5 ${small ? 'text-[12.5px]' : 'text-sm'} text-ink-700`}>
      <MapPin size={small ? 13 : 15} className="mt-0.5 shrink-0 text-brand-500" />
      <span className="line-clamp-2">{address}</span>
    </p>
  );
}

// ─────────── Пустой кошелёк ───────────
export function WalletPill({ balance }: { balance: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[12.5px] font-bold text-ink-900 shadow-card">
      <Wallet size={13} className="text-brand-500" /> {balance} FRP$
    </span>
  );
}
