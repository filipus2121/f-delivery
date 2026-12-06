import type { Order, Role } from './types';

// ─── API ───
export const TOKEN_KEY = 'fdel_token';

export async function api<T = unknown>(path: string, opts: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = opts;
  const headers: Record<string, string> = { ...(rest.headers as Record<string, string>) };
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`/api${path}`, { ...rest, headers, body: json !== undefined ? JSON.stringify(json) : rest.body });
  if (res.status === 401) {
    localStorage.removeItem(TOKEN_KEY);
    if (!location.hash.includes('/login')) location.hash = '#/login';
    throw new Error('Сессия истекла');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || 'Ошибка запроса');
  return data as T;
}

// ─── Деньги ───
export function money(v: number, currency = 'FRP'): string {
  const s = new Intl.NumberFormat('ru-RU').format(v);
  if (currency === 'FRP') return `${s} FRP$`;
  if (currency === 'USD') return `${s} $`;
  if (currency === 'RUB') return `${s} ₽`;
  return `${s} Br`;
}
export function frp(v: number): string {
  return `${new Intl.NumberFormat('ru-RU').format(v)} FRP$`;
}

// ─── Статусы ───
export const STATUS_INFO: Record<string, { label: string; color: string; bg: string; dot: string; step: number }> = {
  created: { label: 'Создан', color: 'text-ink-700', bg: 'bg-gray-100', dot: 'bg-gray-400', step: 0 },
  accepted: { label: 'Принят магазином', color: 'text-amber-700', bg: 'bg-amber-50', dot: 'bg-amber-400', step: 1 },
  preparing: { label: 'Готовится', color: 'text-amber-700', bg: 'bg-amber-50', dot: 'bg-amber-400', step: 2 },
  ready: { label: 'Готов к выдаче', color: 'text-sky-700', bg: 'bg-sky-50', dot: 'bg-sky-400', step: 2 },
  searching: { label: 'Ищет курьера', color: 'text-sky-700', bg: 'bg-sky-50', dot: 'bg-sky-400', step: 3 },
  courier_accepted: { label: 'Курьер принял', color: 'text-violet-700', bg: 'bg-violet-50', dot: 'bg-violet-400', step: 4 },
  awaiting_payment: { label: 'Ожидает подтверждения оплаты', color: 'text-orange-700', bg: 'bg-orange-50', dot: 'bg-orange-400', step: 4 },
  delivering: { label: 'Курьер в пути', color: 'text-blue-700', bg: 'bg-blue-50', dot: 'bg-blue-500', step: 5 },
  delivered: { label: 'Доставлен', color: 'text-emerald-700', bg: 'bg-emerald-50', dot: 'bg-emerald-500', step: 6 },
  cancelled: { label: 'Отменён', color: 'text-red-700', bg: 'bg-red-50', dot: 'bg-red-400', step: -1 },
};
export const statusInfo = (s: string) => STATUS_INFO[s] ?? { label: s, color: 'text-ink-700', bg: 'bg-gray-100', dot: 'bg-gray-400', step: 0 };

export const CUSTOMER_STEPS = ['created', 'accepted', 'preparing', 'searching', 'courier_accepted', 'delivering', 'delivered'];

export function paymentLabel(m?: string, currency?: string) {
  if (m === 'frp') return 'FRP$ (кошелёк)';
  if (m === 'cash') return 'Наличные (BYN)';
  if (m === 'card') return `Карта (${currency === 'USD' ? '$' : currency === 'RUB' ? 'RUB' : 'BYN'})`;
  return m || '';
}
export function paymentShort(m?: string) {
  if (m === 'frp') return 'FRP$';
  if (m === 'cash') return 'Наличные';
  if (m === 'card') return 'Карта';
  return '';
}

// Цвет цены доставки по правилам основателя
export function deliveryFeeStyle(current: number, base: number): { className: string; hint: string } {
  if (base <= 0) return { className: 'text-emerald-600', hint: 'Доставка' };
  if (current < base) return { className: 'text-blue-600', hint: 'ниже обычной' };
  if (current === base) return { className: 'text-emerald-600', hint: 'обычная' };
  const p = ((current - base) / base) * 100;
  if (p <= 10) return { className: 'text-amber-500', hint: 'повышена' };
  return { className: 'text-red-600', hint: 'сильно повышена' };
}

// ─── Форматирование дат ───
export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}
export function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}
export function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', { day: '2-digit', month: 'long' });
}
export function timeAgo(iso: string): string {
  const sec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (sec < 60) return 'только что';
  if (sec < 3600) return `${Math.floor(sec / 60)} мин назад`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} ч назад`;
  return fmtDateTime(iso);
}

// ─── Эмодзи-плейсхолдер для картинок ───
export function emojiOf(s: string): string {
  if (!s) return '🍽️';
  // Если в поле лежит эмодзи — возвращаем его, иначе стандартную иконку
  return /\p{Extended_Pictographic}/u.test(s) ? s : '🍽️';
}
export function isImage(s?: string): boolean {
  return !!s && (s.startsWith('http') || s.startsWith('data:image') || s.startsWith('/'));
}

export const ROLE_LABEL: Record<Role, string> = {
  customer: 'Заказчик',
  courier: 'Курьер',
  company: 'Кампания',
  admin: 'Администратор',
};

export const DEMO_ACCOUNTS = [
  { login: 'ivan', password: 'ivan12345', role: 'Заказчик' },
  { login: 'petya', password: 'petya12345', role: 'Курьер' },
  { login: 'burger', password: 'burger12345', role: 'Кампания' },
  { login: 'admin', password: 'admin12345', role: 'Админ' },
];

export function vibrate(ms = 30) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* noop */
  }
}

export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export function orderTitle(o: Order): string {
  return `Заказ №${o.number}`;
}
