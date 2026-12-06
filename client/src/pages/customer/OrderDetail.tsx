import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ChevronLeft, Copy, CreditCard, Phone, Star, RotateCcw, XCircle, Bike, StickyNote,
  ChevronDown, History, Check, Loader2, Wallet, Banknote, PackageCheck, BadgeCheck,
} from 'lucide-react';
import { useApi, useBus, useCart, useToast } from '../../context';
import { Spinner, EmptyState, StatusTimeline, Modal, DeliveryFee, Notice } from '../../components/ui';
import { api, fmtTime, fmtDateTime, money, paymentLabel, emojiOf, isImage } from '../../lib';
import type { Order } from '../../types';

export default function OrderDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { toast } = useToast();
  const cart = useCart();
  const { data: order, loading, reload } = useApi<Order>(id ? `/orders/${id}` : null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [storeRating, setStoreRating] = useState(5);
  const [courierRating, setCourierRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [busy, setBusy] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [copied, setCopied] = useState('');

  useBus('order:update', () => reload());
  useEffect(() => {
    if (order?.status === 'delivered' && !order.review) {
      const t = setTimeout(() => setReviewOpen(true), 900);
      return () => clearTimeout(t);
    }
  }, [order?.status, order?.review]);

  if (loading) return <Spinner label="Загружаем заказ..." />;
  if (!order) return <EmptyState title="Заказ не найден" action={<Link to="/orders" className="btn-secondary">К заказам</Link>} />;

  const isActive = !['delivered', 'cancelled'].includes(order.status);
  const canCancel = ['created', 'accepted', 'preparing', 'searching'].includes(order.status);
  const cardPay = order.paymentMethod === 'card';
  const cardDetails = order.courier?.cardDetails;
  const cardValue = cardDetails?.[order.currency === 'USD' ? 'USD' : order.currency === 'RUB' ? 'RUB' : 'BYN'];

  const copy = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(key);
      toast('Скопировано', 'success');
      setTimeout(() => setCopied(''), 1500);
    });
  };

  const cancel = async () => {
    setBusy('cancel');
    try {
      await api(`/orders/${order.id}/cancel`, { method: 'POST', json: { reason: cancelReason || 'Отменён заказчиком' } });
      setCancelOpen(false);
      toast('Заказ отменён', 'success');
      reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  };

  const repeat = () => {
    order.items.forEach((i) => {
      if (i.productId) cart.add({ id: i.productId, name: i.name, price: i.price, image: i.image }, order.storeId, order.store.name);
    });
    toast('Товары добавлены в корзину', 'success');
    nav('/cart');
  };

  const submitReview = async () => {
    setBusy('review');
    try {
      await api(`/orders/${order.id}/review`, { method: 'POST', json: { storeRating, courierRating, comment: reviewText } });
      toast('Спасибо за отзыв!', 'success');
      setReviewOpen(false);
      reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  };

  const Stars = ({ value, onChange }: { value: number; onChange: (v: number) => void }) => (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} onClick={() => onChange(n)} className="p-0.5">
          <Star size={26} className={n <= value ? 'text-amber-400' : 'text-ink-100'} fill={n <= value ? 'currentColor' : 'none'} />
        </button>
      ))}
    </div>
  );

  return (
    <div className="min-h-dvh pb-28">
      <header className="sticky top-0 z-30 flex items-center gap-2 bg-[#F5F5F7]/95 px-3 py-3 backdrop-blur">
        <button onClick={() => nav('/orders')} className="rounded-full p-2 hover:bg-white">
          <ChevronLeft size={22} />
        </button>
        <div>
          <h1 className="text-[19px] font-bold">Заказ №{order.number}</h1>
          <p className="text-[12px] text-ink-500">{fmtDateTime(order.createdAt)} · {order.store.name}</p>
        </div>
      </header>

      <div className="space-y-3 px-4">
        <StatusTimeline order={order} />

        {/* Карта: реквизиты курьера */}
        {cardPay && (
          <div className="card p-4">
            <p className="flex items-center gap-1.5 text-[15px] font-bold">
              <CreditCard size={17} className="text-brand-500" /> Оплата картой ({order.currency === 'USD' ? '$' : order.currency})
            </p>
            {order.status === 'searching' || order.status === 'created' || order.status === 'accepted' || order.status === 'preparing' ? (
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-500">
                Реквизиты карты появятся здесь, когда курьер примет заказ. Сумма к переводу: <b className="text-ink-900">{money(order.total, order.currency)}</b>
              </p>
            ) : cardValue ? (
              <>
                <p className="mt-1 text-[12.5px] text-ink-500">Переведите <b className="text-ink-900">{money(order.total, order.currency)}</b> на карту курьера:</p>
                <button onClick={() => copy(cardValue, 'card')} className="mt-2 flex w-full items-center justify-between rounded-xl bg-ink-100/70 px-3.5 py-3 text-left active:scale-[.99] transition">
                  <span className="font-mono text-[13.5px] font-semibold tracking-wide">{cardValue}</span>
                  {copied === 'card' ? <Check size={16} className="text-emerald-600" /> : <Copy size={15} className="text-ink-500" />}
                </button>
                {order.status === 'awaiting_payment' && (
                  <Notice tone="amber" icon={<Loader2 size={15} className="animate-spin" />} title="Ожидаем подтверждения оплаты" text="Курьер проверит перевод и начнёт доставку." />
                )}
                {order.paymentConfirmed && <p className="mt-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-emerald-600"><BadgeCheck size={15} /> Оплата подтверждена курьером</p>}
              </>
            ) : (
              <p className="mt-1.5 text-[13px] text-ink-500">Курьер ещё не указал реквизиты. Свяжется с вами.</p>
            )}
          </div>
        )}

        {/* Курьер */}
        {order.courier && (
          <div className="card flex items-center gap-3 p-4">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-brand-50 text-xl">
              <Bike size={20} className="text-brand-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-bold">{order.courier.name}</p>
              <p className="text-[12px] text-ink-500">Ваш курьер</p>
            </div>
            {order.courier.phone && (
              <a href={`tel:${order.courier.phone}`} className="grid h-10 w-10 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                <Phone size={17} />
              </a>
            )}
          </div>
        )}

        {/* Состав */}
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <p className="text-[15px] font-bold">Состав заказа</p>
            <Link to={`/store/${order.storeId}`} className="text-[12.5px] font-semibold text-brand-500">
              {order.store.name}
            </Link>
          </div>
          <div className="mt-2.5 space-y-2">
            {order.items.map((i) => (
              <div key={i.id} className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-lg">
                  {isImage(i.image) ? <img src={i.image} alt="" className="h-full w-full rounded-lg object-cover" /> : emojiOf(i.image)}
                </span>
                <span className="min-w-0 flex-1 text-[13.5px]">
                  {i.name} <span className="text-ink-300">×{i.qty}</span>
                </span>
                <span className="text-[13.5px] font-medium">{money(i.price * i.qty, order.currency)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 space-y-1.5 border-t border-dashed border-ink-100 pt-2.5 text-[13.5px]">
            <div className="flex justify-between text-ink-500">
              <span className="flex items-center gap-1"><Bike size={13} /> Доставка</span>
              <span>{money(order.deliveryFee, order.currency)}</span>
            </div>
            <div className="flex justify-between text-[16px] font-extrabold">
              <span>Итого</span>
              <span>{money(order.total, order.currency)}</span>
            </div>
            <div className="flex items-center justify-between text-[12.5px] text-ink-500">
              <span className="flex items-center gap-1">
                {order.paymentMethod === 'frp' ? <Wallet size={13} /> : order.paymentMethod === 'cash' ? <Banknote size={13} /> : <CreditCard size={13} />}
                {paymentLabel(order.paymentMethod, order.currency)}
              </span>
              {isActive && order.paymentMethod === 'cash' && <span className="font-semibold text-orange-600">Приготовьте {money(order.total, 'BYN')}</span>}
            </div>
          </div>
        </div>

        {/* Адрес и комментарий */}
        <div className="card space-y-2 p-4 text-[13.5px]">
          <p className="text-[15px] font-bold">Доставка</p>
          <p className="text-ink-700">{order.address}</p>
          {order.comment && (
            <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 p-2.5 text-[12.5px] text-amber-800">
              <StickyNote size={14} className="mt-0.5 shrink-0" /> {order.comment}
            </p>
          )}
        </div>

        {/* Отзыв */}
        {order.status === 'delivered' && (
          order.review ? (
            <div className="card p-4">
              <p className="text-[15px] font-bold">Ваш отзыв</p>
              <div className="mt-2 flex gap-4 text-[13px]">
                <span className="flex items-center gap-1"><Star size={14} className="text-amber-400" fill="currentColor" /> Магазин: {order.review.storeRating}</span>
                <span className="flex items-center gap-1"><Star size={14} className="text-amber-400" fill="currentColor" /> Курьер: {order.review.courierRating}</span>
              </div>
              {order.review.comment && <p className="mt-1.5 text-[13px] text-ink-500">«{order.review.comment}»</p>}
            </div>
          ) : (
            <button onClick={() => setReviewOpen(true)} className="card flex w-full items-center justify-between p-4 text-left">
              <span>
                <span className="block text-[15px] font-bold">Оцените заказ</span>
                <span className="block text-[12.5px] text-ink-500">Как всё прошло? Это важно для сервиса.</span>
              </span>
              <Star size={22} className="text-amber-400" />
            </button>
          )
        )}

        {/* История статусов */}
        <div className="card overflow-hidden">
          <button onClick={() => setShowHistory((v) => !v)} className="flex w-full items-center justify-between p-4 text-left">
            <span className="flex items-center gap-1.5 text-[14.5px] font-bold"><History size={16} /> История заказа</span>
            <ChevronDown size={17} className={`text-ink-300 transition ${showHistory ? 'rotate-180' : ''}`} />
          </button>
          {showHistory && (
            <div className="space-y-2.5 border-t border-ink-100 px-4 py-3">
              {order.events.map((e) => (
                <div key={e.id} className="flex gap-2.5 text-[12.5px]">
                  <span className="w-11 shrink-0 text-ink-300">{fmtTime(e.createdAt)}</span>
                  <div>
                    <p className="font-semibold">{e.statusLabel}</p>
                    <p className="text-ink-500">
                      {e.by}
                      {e.note ? ` · ${e.note}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Действия */}
        <div className="space-y-2">
          {(order.status === 'delivered' || order.status === 'cancelled') && (
            <button onClick={repeat} className="btn-secondary w-full">
              <RotateCcw size={16} /> Повторить заказ
            </button>
          )}
          {canCancel && (
            <button onClick={() => setCancelOpen(true)} className="btn w-full rounded-xl border border-red-100 bg-red-50 py-3 text-red-600">
              <XCircle size={16} /> Отменить заказ
            </button>
          )}
        </div>
      </div>

      {/* Модалка отмены */}
      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Отменить заказ?">
        <p className="text-[13px] text-ink-500">
          {order.paymentMethod === 'frp' ? 'Средства вернутся на ваш кошелёк FRP$.' : 'Заказ будет отменён.'} Курьер ещё не выехал — отмена бесплатна.
        </p>
        <input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Причина (необязательно)" className="input mt-3" maxLength={300} />
        <div className="mt-4 flex gap-2">
          <button onClick={() => setCancelOpen(false)} className="btn-secondary flex-1">Не отменять</button>
          <button onClick={cancel} disabled={busy === 'cancel'} className="btn flex-1 bg-red-500 py-3 text-white">
            {busy === 'cancel' ? <Loader2 size={16} className="animate-spin" /> : 'Да, отменить'}
          </button>
        </div>
      </Modal>

      {/* Модалка отзыва */}
      <Modal open={reviewOpen} onClose={() => setReviewOpen(false)} title="Оцените заказ">
        <div className="space-y-4">
          <div>
            <p className="mb-1 text-[13.5px] font-semibold">Магазин {order.store.name}</p>
            <Stars value={storeRating} onChange={setStoreRating} />
          </div>
          <div>
            <p className="mb-1 text-[13.5px] font-semibold">Курьер {order.courier?.name ?? ''}</p>
            <Stars value={courierRating} onChange={setCourierRating} />
          </div>
          <textarea value={reviewText} onChange={(e) => setReviewText(e.target.value)} placeholder="Комментарий (необязательно)" rows={3} className="input resize-none" maxLength={500} />
          <button onClick={submitReview} disabled={busy === 'review'} className="btn-primary w-full">
            {busy === 'review' ? <Loader2 size={17} className="animate-spin" /> : 'Отправить отзыв'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
