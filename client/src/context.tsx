import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { api, TOKEN_KEY, vibrate } from './lib';
import type { Notification, User } from './types';

// ───────────────────────── Auth ─────────────────────────
interface AuthCtx {
  user: User | null;
  ready: boolean;
  login: (login: string, password: string) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}
const AuthContext = createContext<AuthCtx>(null as never);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const refreshUser = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) return setUser(null);
    try {
      setUser(await api<User>('/auth/me'));
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      await refreshUser();
      setReady(true);
    })();
  }, [refreshUser]);

  const login = useCallback(async (loginName: string, password: string) => {
    const res = await api<{ token: string; user: User }>('/auth/login', { method: 'POST', json: { login: loginName, password } });
    localStorage.setItem(TOKEN_KEY, res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    location.hash = '#/login';
  }, []);

  return <AuthContext.Provider value={{ user, ready, login, logout, refreshUser }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);

// ───────────────────────── Toasts ─────────────────────────
interface ToastItem {
  id: number;
  text: string;
  kind: 'success' | 'error' | 'info';
}
const ToastContext = createContext<{ toast: (text: string, kind?: ToastItem['kind']) => void }>({ toast: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);
  const toast = useCallback((text: string, kind: ToastItem['kind'] = 'info') => {
    const id = ++counter.current;
    setItems((s) => [...s, { id, text, kind }]);
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 3800);
  }, []);
  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed left-0 right-0 top-3 z-[100] flex flex-col items-center gap-2 px-4 pointer-events-none">
        {items.map((t) => (
          <div
            key={t.id}
            className={`animate-slideUp pointer-events-auto w-full max-w-sm rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${
              t.kind === 'success' ? 'bg-emerald-600' : t.kind === 'error' ? 'bg-red-500' : 'bg-ink-900'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);

// ───────────────────────── Socket bus ─────────────────────────
type BusEvent = 'order:update' | 'feed:update' | 'wallet:update' | 'notification';
const SocketContext = createContext<{
  socket: Socket | null;
  on: (event: BusEvent, fn: (data?: unknown) => void) => () => void;
}>({ socket: null, on: () => () => {} });

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const bus = useRef(new EventTarget());
  const token = localStorage.getItem(TOKEN_KEY);

  useEffect(() => {
    if (!user || !token) {
      setSocket(null);
      return;
    }
    const s = io({ auth: { token }, transports: ['websocket', 'polling'] });
    const fire = (ev: BusEvent) => (d: unknown) => {
      bus.current.dispatchEvent(new CustomEvent(ev, { detail: d }));
    };
    s.on('order:update', fire('order:update'));
    s.on('feed:update', fire('feed:update'));
    s.on('wallet:update', fire('wallet:update'));
    s.on('notification', fire('notification'));
    setSocket(s);
    return () => {
      s.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const on = useCallback((event: BusEvent, fn: (data?: unknown) => void) => {
    const handler = (e: Event) => fn((e as CustomEvent).detail);
    bus.current.addEventListener(event, handler);
    return () => bus.current.removeEventListener(event, handler);
  }, []);

  return <SocketContext.Provider value={{ socket, on }}>{children}</SocketContext.Provider>;
}
export const useSocket = () => useContext(SocketContext);

export function useBus(event: BusEvent, fn: () => void) {
  const { on } = useSocket();
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => on(event, () => ref.current()), [event, on]);
}

// ───────────────────────── Notifications ─────────────────────────
interface NotifCtx {
  items: Notification[];
  unread: number;
  refresh: () => Promise<void>;
  markAllRead: () => Promise<void>;
  enablePush: () => Promise<void>;
}
const NotifContext = createContext<NotifCtx>(null as never);

export function NotifProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<Notification[]>([]);

  const refresh = useCallback(async () => {
    if (!user) return setItems([]);
    try {
      setItems(await api<Notification[]>('/notifications'));
    } catch {
      /* noop */
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Realtime: приходит уведомление
  const { on } = useSocket();
  useEffect(() => {
    return on('notification', (data) => {
      const d = data as { title?: string } | undefined;
      refresh();
      vibrate(40);
      if (d?.title) {
        toast(d.title, 'info');
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
          navigator.serviceWorker?.getRegistration().then((reg) => {
            reg?.showNotification(d.title!, { body: d.title, icon: '/icon-192.png' });
          });
        }
      }
    });
  }, [on, refresh, toast]);

  const markAllRead = useCallback(async () => {
    await api('/notifications/read', { method: 'POST', json: {} }).catch(() => {});
    setItems((s) => s.map((n) => ({ ...n, read: true })));
  }, []);

  const enablePush = useCallback(async () => {
    if (typeof Notification === 'undefined') return toast('Браузер не поддерживает уведомления', 'error');
    const p = await Notification.requestPermission();
    if (p === 'granted') {
      await navigator.serviceWorker?.register('/sw.js').catch(() => {});
      toast('Push-уведомления включены', 'success');
    } else toast('Разрешение на уведомления не выдано', 'error');
  }, [toast]);

  const unread = items.filter((n) => !n.read).length;
  return (
    <NotifContext.Provider value={{ items, unread, refresh, markAllRead, enablePush }}>{children}</NotifContext.Provider>
  );
}
export const useNotif = () => useContext(NotifContext);

// ───────────────────────── Cart ─────────────────────────
export interface CartLine {
  productId: string;
  name: string;
  price: number;
  image: string;
  qty: number;
}
interface CartState {
  storeId: string | null;
  storeName: string;
  lines: Record<string, CartLine>;
}
interface CartCtx {
  storeId: string | null;
  storeName: string;
  lines: CartLine[];
  count: number;
  total: number;
  add: (p: { id: string; name: string; price: number; image: string }, storeId: string, storeName: string) => void;
  setQty: (productId: string, qty: number) => void;
  clear: () => void;
  qtyOf: (productId: string) => number;
}
const CartContext = createContext<CartCtx>(null as never);
const CART_KEY = 'fdel_cart';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CartState>(() => {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY) || '') || { storeId: null, storeName: '', lines: {} };
    } catch {
      return { storeId: null, storeName: '', lines: {} };
    }
  });

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(state));
  }, [state]);

  const add = useCallback((p: { id: string; name: string; price: number; image: string }, storeId: string, storeName: string) => {
    vibrate(20);
    setState((s) => {
      const base: CartState = s.storeId && s.storeId !== storeId ? { storeId, storeName, lines: {} } : { ...s, storeId, storeName };
      const cur = base.lines[p.id];
      return {
        ...base,
        lines: { ...base.lines, [p.id]: { productId: p.id, name: p.name, price: p.price, image: p.image, qty: (cur?.qty ?? 0) + 1 } },
      };
    });
  }, []);

  const setQty = useCallback((productId: string, qty: number) => {
    setState((s) => {
      const lines = { ...s.lines };
      if (qty <= 0) delete lines[productId];
      else if (lines[productId]) lines[productId] = { ...lines[productId], qty };
      const empty = Object.keys(lines).length === 0;
      return { storeId: empty ? null : s.storeId, storeName: empty ? '' : s.storeName, lines };
    });
  }, []);

  const clear = useCallback(() => setState({ storeId: null, storeName: '', lines: {} }), []);

  const lines = useMemo(() => Object.values(state.lines), [state.lines]);
  const value: CartCtx = {
    storeId: state.storeId,
    storeName: state.storeName,
    lines,
    count: lines.reduce((s, l) => s + l.qty, 0),
    total: lines.reduce((s, l) => s + l.price * l.qty, 0),
    add,
    setQty,
    clear,
    qtyOf: (id) => state.lines[id]?.qty ?? 0,
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
export const useCart = () => useContext(CartContext);

// ───────────────────────── Data fetching ─────────────────────────
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(!!path);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!path) return;
    try {
      setData(await api<T>(path));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);
  return { data, loading, error, setData, reload: load };
}
