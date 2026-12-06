import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, ShoppingBag, Bike, ChevronLeft } from 'lucide-react';
import { useApi, useCart, useToast } from '../../context';
import { EmptyState, DeliveryFee } from '../../components/ui';
import { emojiOf, isImage, money } from '../../lib';
import type { Store } from '../../types';

export default function CartPage() {
  const cart = useCart();
  const nav = useNavigate();
  const { toast } = useToast();
  const { data: store } = useApi<Store>(cart.storeId ? `/stores/${cart.storeId}` : null);

  if (cart.count === 0 || !cart.storeId) {
    return (
      <div className="pt-10">
        <EmptyState
          icon={<ShoppingBag size={26} />}
          title="Корзина пуста"
          text="Выберите магазин и добавьте товары — они появятся здесь."
          action={<Link to="/" className="btn-primary">Перейти к магазинам</Link>}
        />
      </div>
    );
  }

  const deliveryFee = store?.deliveryFee ?? 0;
  const total = cart.total + deliveryFee;

  return (
    <div className="min-h-dvh pb-40">
      <header className="sticky top-0 z-30 flex items-center gap-2 bg-[#F5F5F7]/95 px-3 py-3 backdrop-blur">
        <button onClick={() => nav(-1)} className="rounded-full p-2 hover:bg-white">
          <ChevronLeft size={22} />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-[19px] font-bold">Корзина</h1>
          <p className="truncate text-[12.5px] text-ink-500">{cart.storeName}</p>
        </div>
        <button onClick={() => { cart.clear(); toast('Корзина очищена'); }} className="ml-auto rounded-full p-2 text-ink-500 hover:bg-white">
          <Trash2 size={19} />
        </button>
      </header>

      <div className="space-y-3 px-4 py-2">
        <div className="card divide-y divide-ink-100/70">
          {cart.lines.map((l) => (
            <div key={l.productId} className="flex items-center gap-3 p-3.5">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-2xl">
                {isImage(l.image) ? <img src={l.image} alt="" className="h-full w-full rounded-xl object-cover" /> : emojiOf(l.image)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold">{l.name}</p>
                <p className="text-[12.5px] text-ink-500">{money(l.price)}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button onClick={() => cart.setQty(l.productId, l.qty - 1)} className="grid h-7 w-7 place-items-center rounded-lg bg-white shadow-card">
                  {l.qty === 1 ? <Trash2 size={13} className="text-brand-500" /> : <Minus size={14} />}
                </button>
                <span className="w-5 text-center text-[14px] font-bold">{l.qty}</span>
                <button onClick={() => cart.setQty(l.productId, l.qty + 1)} className="grid h-7 w-7 place-items-center rounded-lg bg-white shadow-card">
                  <Plus size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Итоги */}
        <div className="card space-y-2.5 p-4 text-[14px]">
          <div className="flex justify-between">
            <span className="text-ink-500">Товары</span>
            <span className="font-semibold">{money(cart.total)}</span>
          </div>
          <div className="flex justify-between">
            <span className="flex items-center gap-1.5 text-ink-500">
              <Bike size={15} /> Доставка
            </span>
            {store ? <DeliveryFee current={store.deliveryFee} base={store.deliveryFeeBase} /> : <span>—</span>}
          </div>
          <div className="border-t border-ink-100 pt-2.5 text-[16px] font-extrabold">
            <div className="flex justify-between">
              <span>Итого</span>
              <span>{money(total)}</span>
            </div>
          </div>
        </div>

        <p className="px-1 text-[12px] leading-relaxed text-ink-500">
          Оплата с кошелька FRP$ спишется при оформлении заказа. Наличными или на карту — курьеру при получении.
        </p>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-white/95 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 backdrop-blur">
        <Link to="/checkout" className="btn-primary mx-auto flex max-w-2xl justify-center py-3.5 text-[15.5px]">
          Оформить заказ · {money(total)}
        </Link>
      </div>
    </div>
  );
}
