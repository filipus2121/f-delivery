import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin, Plus, Wallet, Banknote, CreditCard, ChevronLeft, Loader2, Bike, Bookmark, Check,
  AlertTriangle, Info, Smartphone,
} from 'lucide-react';
import { useApi, useAuth, useCart, useToast } from '../../context';
import { api, money } from '../../lib';
import type { Order, SavedAddress, Store } from '../../types';
import { Modal } from '../../components/ui';

type Pay = 'frp' | 'cash' | 'card';

const PAY_OPTIONS: { id: Pay; label: string; icon: React.ReactNode; hint: string }[] = [
  { id: 'frp', label: 'FRP$', icon: <Wallet size={19} />, hint: 'С кошелька в приложении' },
  { id: 'cash', label: 'Наличные', icon: <Banknote size={19} />, hint: 'BYN курьеру при получении' },
  { id: 'card', label: 'Карта', icon: <CreditCard size={19} />, hint: 'Перевод на карту курьера' },
];

export default function Checkout() {
  const cart = useCart();
  const nav = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const { data: store } = useApi<Store>(cart.storeId ? `/stores/${cart.storeId}` : null);
  const { data: wallet, reload: reloadWallet } = useApi<{ balance: number }>('/wallet');
  const { data: saved } = useApi<SavedAddress[]>('/addresses');

  const [address, setAddress] = useState('');
  const [comment, setComment] = useState('');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [pay, setPay] = useState<Pay>('frp');
  const [currency, setCurrency] = useState<'BYN' | 'USD' | 'RUB'>('BYN');
  const [submitting, setSubmitting] = useState(false);
  const [saveAddr, setSaveAddr] = useState(false);
  const [saveLabel, setSaveLabel] = useState('');
  const [addrModal, setAddrModal] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [addrList, setAddrList] = useState<SavedAddress[]>([]);

  useEffect(() => {
    if (saved) setAddrList(saved);
  }, [saved]);

  const deliveryFee = store?.deliveryFee ?? 0;
  const total = cart.total + deliveryFee;
  const insufficient = pay === 'frp' && (wallet?.balance ?? 0) < total;

  const canSubmit = address.trim().length >= 3 && cart.count > 0 && !insufficient && !submitting;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const order = await api<Order>('/orders', {
        method: 'POST',
        json: {
          storeId: cart.storeId,
          items: cart.lines.map((l) => ({ productId: l.productId, qty: l.qty })),
          address: address.trim(),
          comment: comment.trim() || undefined,
          phone: phone.trim() || undefined,
          paymentMethod: pay,
          currency: pay === 'card' ? currency : undefined,
        },
      });
      if (saveAddr) {
        await api('/addresses', { method: 'POST', json: { label: saveLabel || 'Адрес', address: address.trim() } }).catch(() => {});
      }
      cart.clear();
      reloadWallet();
      nav(`/orders/${order.id}`, { replace: true });
      toast('Заказ создан!', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.count === 0) {
    return (
      <div className="grid min-h-dvh place-items-center px-6 text-center">
        <div>
          <p className="text-lg font-bold">Корзина пуста</p>
          <Link to="/" className="btn-primary mt-4">К магазинам</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh pb-40">
      <header className="sticky top-0 z-30 flex items-center gap-2 bg-[#F5F5F7]/95 px-3 py-3 backdrop-blur">
        <button onClick={() => nav(-1)} className="rounded-full p-2 hover:bg-white">
          <ChevronLeft size={22} />
        </button>
        <div>
          <h1 className="text-[19px] font-bold">Оформление заказа</h1>
          <p className="text-[12.5px] text-ink-500">{cart.storeName}</p>
        </div>
      </header>

      <div className="space-y-3 px-4 pb-4">
        {/* Адрес */}
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[15px] font-bold">
              <MapPin size={17} className="text-brand-500" /> Адрес доставки
            </p>
            <button onClick={() => setAddrModal(true)} className="text-[12.5px] font-semibold text-brand-500">
              Мои адреса
            </button>
          </div>
          {!!addrList.length && (
            <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1">
              {addrList.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setAddress(a.address)}
                  className={`chip shrink-0 ${address === a.address ? 'bg-brand-50 !text-brand-600 ring-1 ring-brand-200' : 'chip-idle'}`}
                >
                  <Bookmark size={13} /> {a.label}
                </button>
              ))}
            </div>
          )}
          <textarea
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="RP-адрес в свободной форме: район, дом, квартира, ориентиры…"
            rows={2}
            className="input mt-2.5 resize-none"
            maxLength={300}
          />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Телефон (необязательно)" className="input mt-2 text-[14px]" maxLength={30} inputMode="tel" />
          <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-[12.5px] text-ink-500">
            <input type="checkbox" checked={saveAddr} onChange={(e) => setSaveAddr(e.target.checked)} className="h-4 w-4 accent-brand-500" />
            Сохранить этот адрес
          </label>
          {saveAddr && <input value={saveLabel} onChange={(e) => setSaveLabel(e.target.value)} placeholder="Название (Дом, Работа…)" className="input mt-2 text-[13px]" maxLength={50} />}
        </div>

        {/* Комментарий */}
        <div className="card p-4">
          <p className="text-[15px] font-bold">Комментарий курьеру</p>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Домофон, подъезд, как найти…" rows={2} className="input mt-2.5 resize-none" maxLength={500} />
        </div>

        {/* Оплата */}
        <div className="card p-4">
          <p className="text-[15px] font-bold">Способ оплаты</p>
          <div className="mt-3 space-y-2">
            {PAY_OPTIONS.map((o) => (
              <button
                key={o.id}
                onClick={() => setPay(o.id)}
                className={`flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left transition ${
                  pay === o.id ? 'border-brand-500 bg-brand-50/40' : 'border-ink-100 hover:border-ink-300/50'
                }`}
              >
                <span className={`grid h-10 w-10 place-items-center rounded-xl ${pay === o.id ? 'bg-brand-500 text-white' : 'bg-ink-100 text-ink-700'}`}>{o.icon}</span>
                <span className="flex-1">
                  <span className="block text-[14.5px] font-semibold">{o.label}</span>
                  <span className="block text-[12px] text-ink-500">{o.hint}</span>
                </span>
                {pay === o.id && <Check size={18} className="text-brand-500" />}
              </button>
            ))}
          </div>

          {pay === 'card' && (
            <div className="mt-3 rounded-xl bg-blue-50 p-3 text-[12.5px] leading-relaxed text-blue-800">
              <p className="flex gap-1.5 font-semibold"><Info size={14} className="mt-0.5 shrink-0" /> Как работает оплата картой</p>
              <p className="mt-1 opacity-90">Выберите валюту. Реквизиты карты курьера появятся на странице заказа после того, как курьер примет заказ. Переведите сумму вручную — курьер подтвердит получение.</p>
              <div className="mt-2 flex gap-2">
                {(['BYN', 'USD', 'RUB'] as const).map((c) => (
                  <button
                    key={c}
                    onClick={() => setCurrency(c)}
                    className={`chip !py-1 text-[12.5px] ${currency === c ? 'bg-blue-800 !text-white' : 'bg-white text-blue-800'}`}
                  >
                    {c === 'USD' ? '$' : c === 'RUB' ? 'RUB' : 'BYN'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {pay === 'frp' && (
            <div className={`mt-3 flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium ${insufficient ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>
              <span className="flex items-center gap-1.5">
                <Wallet size={14} /> Баланс: {money(wallet?.balance ?? 0)}
              </span>
              {insufficient ? (
                <Link to="/wallet" className="font-bold underline">Пополнить</Link>
              ) : (
                <span>Хватает ✓</span>
              )}
            </div>
          )}
          {insufficient && (
            <p className="mt-2 flex items-start gap-1.5 text-[12px] text-red-600">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" /> Недостаточно средств. Создайте запрос на пополнение в кошельке — администратор подтвердит его вручную.
            </p>
          )}
        </div>

        {/* Состав заказа */}
        <div className="card p-4">
          <p className="text-[15px] font-bold">Состав заказа</p>
          <div className="mt-2.5 space-y-1.5 text-[13.5px]">
            {cart.lines.map((l) => (
              <div key={l.productId} className="flex justify-between gap-3">
                <span className="text-ink-700">
                  {l.name} <span className="text-ink-300">×{l.qty}</span>
                </span>
                <span className="shrink-0 font-medium">{money(l.price * l.qty)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-dashed border-ink-100 pt-2 text-ink-500">
              <span className="flex items-center gap-1"><Bike size={13} /> Доставка</span>
              <span>{money(deliveryFee)}</span>
            </div>
            <div className="flex justify-between text-[16px] font-extrabold">
              <span>Итого</span>
              <span>{money(total)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Нижняя кнопка */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-white/95 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 backdrop-blur">
        <button onClick={submit} disabled={!canSubmit} className="btn-primary mx-auto flex w-full max-w-2xl items-center justify-center py-3.5 text-[15.5px]">
          {submitting ? <Loader2 size={19} className="animate-spin" /> : `Подтвердить · ${money(total)}`}
        </button>
        <p className="mx-auto mt-1.5 max-w-2xl text-center text-[10.5px] text-ink-300">
          {pay === 'frp' ? 'Средства спишутся сразу. При отмене — вернутся на кошелёк.' : 'Оплата курьеру при получении заказа.'}
        </p>
      </div>

      {/* Модалка сохранённых адресов */}
      <Modal open={addrModal} onClose={() => setAddrModal(false)} title="Мои адреса">
        <div className="space-y-2">
          {addrList.length === 0 && <p className="text-sm text-ink-500">Сохранённых адресов пока нет.</p>}
          {addrList.map((a) => (
            <div key={a.id} className="flex items-center gap-2 rounded-xl bg-ink-100/60 p-2.5">
              <button
                className="min-w-0 flex-1 text-left"
                onClick={() => { setAddress(a.address); setAddrModal(false); }}
              >
                <p className="text-[13.5px] font-semibold">{a.label}</p>
                <p className="truncate text-[12px] text-ink-500">{a.address}</p>
              </button>
              <button
                onClick={async () => {
                  await api(`/addresses/${a.id}`, { method: 'DELETE' }).catch(() => {});
                  setAddrList((s) => s.filter((x) => x.id !== a.id));
                }}
                className="text-[11.5px] font-semibold text-red-500"
              >
                Удалить
              </button>
            </div>
          ))}
          <div className="rounded-xl border-2 border-dashed border-ink-100 p-3">
            <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Название (Дом)" className="input text-[13px]" maxLength={50} />
            <textarea value={newAddress} onChange={(e) => setNewAddress(e.target.value)} placeholder="Адрес в свободной форме" rows={2} className="input mt-2 resize-none text-[13px]" maxLength={300} />
            <button
              className="btn-secondary btn-sm mt-2 w-full"
              onClick={async () => {
                if (!newLabel || newAddress.length < 3) return toast('Заполните название и адрес', 'error');
                try {
                  const a = await api<SavedAddress>('/addresses', { method: 'POST', json: { label: newLabel, address: newAddress } });
                  setAddrList((s) => [...s, a]);
                  setNewLabel('');
                  setNewAddress('');
                  toast('Адрес сохранён', 'success');
                } catch (e) {
                  toast((e as Error).message, 'error');
                }
              }}
            >
              <Plus size={14} /> Добавить адрес
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
