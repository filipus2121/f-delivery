import React, { useMemo, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Plus, Minus, Star, Clock, ChevronLeft, Info } from 'lucide-react';
import { useApi, useCart, useToast } from '../../context';
import { Spinner, EmptyState, DeliveryFee, CartBar } from '../../components/ui';
import { emojiOf, isImage, money } from '../../lib';
import type { Product, Store } from '../../types';

export default function StorePage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { toast } = useToast();
  const { data: store, loading } = useApi<Store>(id ? `/stores/${id}` : null);
  const cart = useCart();
  const [cat, setCat] = useState<string | 'all'>('all');
  const [expanded, setExpanded] = useState<Product | null>(null);

  const categories = useMemo(() => {
    const list: string[] = [];
    store?.products?.forEach((p) => {
      if (!list.includes(p.category)) list.push(p.category);
    });
    return list;
  }, [store]);

  const products = useMemo(() => {
    if (!store?.products) return [];
    return store.products.filter((p) => cat === 'all' || p.category === cat);
  }, [store, cat]);

  if (loading) return <Spinner label="Открываем магазин..." />;
  if (!store) return <EmptyState title="Магазин не найден" action={<Link className="btn-secondary" to="/">На главную</Link>} />;

  const add = (p: Product) => {
    if (!p.available) return toast('Товар закончился', 'error');
    cart.add({ id: p.id, name: p.name, price: p.price, image: p.image }, store.id, store.name);
  };

  return (
    <div className="min-h-dvh">
      {/* Обложка */}
      <div className="relative">
        {isImage(store.cover) ? (
          <img src={store.cover} alt="" className="h-48 w-full object-cover" />
        ) : (
          <div className="flex h-48 w-full items-center justify-center bg-gradient-to-br from-brand-200 via-brand-100 to-amber-100">
            <span className="text-7xl drop-shadow">{emojiOf(store.logo)}</span>
          </div>
        )}
        <button onClick={() => nav(-1)} className="absolute left-3 top-[max(12px,env(safe-area-inset-top))] grid h-10 w-10 place-items-center rounded-full bg-white/90 shadow backdrop-blur active:scale-95">
          <ChevronLeft size={20} />
        </button>
        {!store.open && (
          <div className="absolute inset-0 grid place-items-center bg-black/40 backdrop-blur-[1px]">
            <span className="rounded-full bg-white px-4 py-2 text-sm font-bold">Магазин закрыт</span>
          </div>
        )}
      </div>

      {/* Инфо о магазине */}
      <div className="-mt-6 rounded-t-3xl bg-[#F5F5F7] px-4 pb-2 pt-4">
        <div className="flex items-start gap-3">
          <div className="relative z-10 -mt-9 grid h-16 w-16 shrink-0 place-items-center rounded-2xl border-4 border-[#F5F5F7] bg-white text-3xl shadow-card">
            {emojiOf(store.logo)}
          </div>
          <div className="min-w-0">
            <h1 className="text-[21px] font-extrabold leading-tight">{store.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-500">
              <span className="flex items-center gap-0.5 font-semibold text-emerald-700">
                <Star size={13} fill="currentColor" /> {store.rating.toFixed(1)}
              </span>
              <span className="flex items-center gap-1">
                <Clock size={13} /> {store.deliveryMinutes} мин
              </span>
              <DeliveryFee current={store.deliveryFee} base={store.deliveryFeeBase} />
              <span className="rounded-md bg-white px-1.5 py-0.5 text-[11.5px] font-medium">{store.category}</span>
            </div>
          </div>
        </div>
        {store.description && <p className="mt-2.5 text-[13.5px] leading-relaxed text-ink-500">{store.description}</p>}
        <p className="mt-1 text-[12px] text-ink-300">
          Работает {store.openTime}–{store.closeTime}
        </p>
      </div>

      {/* Категории */}
      <div className="sticky top-0 z-20 bg-[#F5F5F7]/95 pt-2 backdrop-blur">
        <div className="flex gap-2 overflow-x-auto px-4 pb-2">
          <button onClick={() => setCat('all')} className={`chip ${cat === 'all' ? 'chip-active' : 'chip-idle'}`}>
            Всё меню
          </button>
          {categories.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`chip ${cat === c ? 'chip-active' : 'chip-idle'}`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Товары */}
      <div className="space-y-2.5 px-4 pb-40 pt-1">
        {products.map((p) => {
          const qty = cart.qtyOf(p.id);
          return (
            <div key={p.id} className={`card flex gap-3 p-3 ${!p.available ? 'opacity-55' : ''}`} onClick={() => setExpanded(p)} role="button">
              <div className="grid h-[86px] w-[86px] shrink-0 place-items-center rounded-xl bg-gradient-to-br from-orange-50 to-brand-50 text-4xl">
                {isImage(p.image) ? <img src={p.image} alt="" className="h-full w-full rounded-xl object-cover" /> : emojiOf(p.image)}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[14.5px] font-semibold leading-snug">{p.name}</p>
                  {qty > 0 && <span className="badge bg-brand-500 px-1.5 !text-[10px] text-white">{qty}</span>}
                </div>
                {p.description && <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-ink-500">{p.description}</p>}
                <div className="mt-auto flex items-center justify-between pt-1.5">
                  <span className="text-[15px] font-extrabold">{money(p.price)}</span>
                  {!p.available ? (
                    <span className="text-[11.5px] font-semibold text-ink-300">Нет в наличии</span>
                  ) : qty === 0 ? (
                    <button
                      onClick={(e) => { e.stopPropagation(); add(p); }}
                      className="grid h-8 w-9 place-items-center rounded-lg bg-brand-50 text-brand-500 transition active:scale-90"
                      aria-label="Добавить"
                    >
                      <Plus size={17} strokeWidth={2.6} />
                    </button>
                  ) : (
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => cart.setQty(p.id, qty - 1)} className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-500 active:scale-90 transition">
                        <Minus size={15} strokeWidth={2.6} />
                      </button>
                      <span className="w-6 text-center text-[14px] font-bold">{qty}</span>
                      <button onClick={() => cart.setQty(p.id, qty + 1)} className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500 text-white active:scale-90 transition">
                        <Plus size={15} strokeWidth={2.6} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {products.length === 0 && <EmptyState icon={<Info size={26} />} title="В этой категории пусто" />}
      </div>

      {/* Ссылка на корзину */}
      {cart.storeId === store.id && <CartBar count={cart.count} total={cart.total} label={`Корзина · ${store.name}`} to="/cart" />}

      {/* Модалка товара */}
      {expanded && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40" onClick={() => setExpanded(null)}>
          <div className="animate-slideUp w-full max-w-2xl rounded-t-3xl bg-white p-5 pb-8" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-4 grid h-40 w-40 place-items-center rounded-3xl bg-gradient-to-br from-orange-50 to-brand-50 text-7xl">
              {isImage(expanded.image) ? <img src={expanded.image} alt="" className="h-full w-full rounded-3xl object-cover" /> : emojiOf(expanded.image)}
            </div>
            <h3 className="text-[19px] font-bold">{expanded.name}</h3>
            {expanded.description && <p className="mt-1 text-[13.5px] leading-relaxed text-ink-500">{expanded.description}</p>}
            <div className="mt-4 flex items-center justify-between">
              <span className="text-[20px] font-extrabold">{money(expanded.price)}</span>
              <button
                onClick={() => { add(expanded); setExpanded(null); }}
                disabled={!expanded.available}
                className="btn-primary"
              >
                {expanded.available ? 'Добавить в корзину' : 'Нет в наличии'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
