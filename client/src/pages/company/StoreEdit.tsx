import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ChevronLeft, Save, Loader2, Plus, Trash2, Pencil, Bike, Package, Power, Info, TrendingDown, TrendingUp, Minus,
} from 'lucide-react';
import { useApi, useToast } from '../../context';
import { Spinner, EmptyState, Modal, DeliveryFee } from '../../components/ui';
import { api, deliveryFeeStyle, emojiOf, isImage, money } from '../../lib';
import type { Product, Store } from '../../types';

export default function StoreEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const { toast } = useToast();
  const { data: stores, loading } = useApi<Store[]>('/stores/company/mine');
  const { data: products, reload: reloadProducts } = useApi<Product[]>(id ? `/stores/${id}/products` : null);
  const store = useMemo(() => stores?.find((s) => s.id === id), [stores, id]);

  const [form, setForm] = useState<Partial<Store>>({});
  const [busy, setBusy] = useState('');
  const [prodModal, setProdModal] = useState<Product | 'new' | null>(null);
  const fps = useMemo(() => (store ? deliveryFeeStyle(store.deliveryFee, store.deliveryFeeBase) : null), [store]);

  useEffect(() => {
    if (store) setForm({
      name: store.name, description: store.description, logo: store.logo, cover: store.cover, category: store.category,
      open: store.open, openTime: store.openTime, closeTime: store.closeTime, deliveryMinutes: store.deliveryMinutes,
      deliveryFeeBase: store.deliveryFeeBase,
    });
  }, [store]);

  if (loading) return <Spinner label="Загружаем магазин..." />;
  if (!store) return <EmptyState title="Магазин не найден" action={<button className="btn-secondary" onClick={() => nav('/company/stores')}>Назад</button>} />;

  const save = async () => {
    setBusy('save');
    try {
      await api(`/stores/${store.id}`, { method: 'PATCH', json: { ...form, deliveryFeeBase: Number(form.deliveryFeeBase) || 0 } });
      toast('Магазин сохранён', 'success');
      nav(0 as never);
      location.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  };

  const toggleOpen = async () => {
    setBusy('open');
    try {
      await api(`/stores/${store.id}`, { method: 'PATCH', json: { open: !store.open } });
      toast(store.open ? 'Магазин закрыт' : 'Магазин открыт', 'success');
      location.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  };

  const adjustFee = async (percent: number) => {
    setBusy('fee');
    try {
      await api(`/stores/${store.id}/delivery-fee`, { method: 'POST', json: { percent } });
      toast(`Стоимость доставки: ${percent > 0 ? '+' : ''}${percent}%`, 'success');
      location.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  };

  const resetFee = async () => {
    setBusy('fee');
    try {
      await api(`/stores/${store.id}`, { method: 'PATCH', json: { deliveryFee: store.deliveryFeeBase } });
      toast('Стоимость доставки вернулась к обычной', 'success');
      location.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="pb-8">
      <header className="sticky top-0 z-30 flex items-center gap-2 bg-[#F5F5F7]/95 px-3 py-3 backdrop-blur">
        <button onClick={() => nav('/company/stores')} className="rounded-full p-2 hover:bg-white"><ChevronLeft size={22} /></button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[18px] font-bold">{store.name}</h1>
          <p className="text-[12px] text-ink-500">{store._count?.products ?? products?.length ?? 0} товаров · рейтинг {store.rating.toFixed(1)}</p>
        </div>
        <button onClick={toggleOpen} disabled={busy === 'open'} className={`btn btn-sm !py-2 ${store.open ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
          <Power size={14} /> {store.open ? 'Открыт' : 'Закрыт'}
        </button>
      </header>

      <div className="space-y-3 px-4">
        {/* Доставка с цветовым кодом */}
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[15px] font-bold"><Bike size={17} className="text-brand-500" /> Стоимость доставки</p>
            <span className={`rounded-lg px-2 py-1 text-[13px] font-extrabold ${fps?.className}`}>{money(store.deliveryFee)}</span>
          </div>
          <p className="mt-0.5 text-[12px] text-ink-500">
            Обычная: {money(store.deliveryFeeBase)} · сейчас <b className={fps?.className}>{fps?.hint}</b>
          </p>
          <div className="mt-2.5 grid grid-cols-5 gap-1.5">
            {[-20, -10, 0, 10, 25].map((p) => (
              <button
                key={p}
                onClick={() => (p === 0 ? resetFee() : adjustFee(p))}
                disabled={busy === 'fee'}
                className="flex flex-col items-center rounded-lg bg-ink-100/70 py-1.5 text-[10.5px] font-semibold text-ink-700 hover:bg-ink-100 active:scale-95 transition"
              >
                {p === 0 ? <Minus size={12} /> : p < 0 ? <TrendingDown size={12} className="text-blue-600" /> : <TrendingUp size={12} className="text-red-500" />}
                {p === 0 ? 'Обычная' : `${p > 0 ? '+' : ''}${p}%`}
              </button>
            ))}
          </div>
          <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-center text-[10px] text-ink-500">
            <span className="rounded-md bg-blue-50 py-1 font-medium text-blue-600">− ниже обычной</span>
            <span className="rounded-md bg-emerald-50 py-1 font-medium text-emerald-600">обычная</span>
            <span className="rounded-md bg-amber-50 py-1 font-medium text-amber-600">+1–10%</span>
            <span className="rounded-md bg-red-50 py-1 font-medium text-red-600">+11–50%</span>
          </div>
        </div>

        {/* Настройки */}
        <div className="card p-4">
          <p className="text-[15px] font-bold">Настройки точки</p>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            <div>
              <label className="label">Название</label>
              <input value={form.name ?? ''} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="input !py-2.5 text-[13.5px]" maxLength={80} />
            </div>
            <div>
              <label className="label">Логотип (эмодзи/URL)</label>
              <input value={form.logo ?? ''} onChange={(e) => setForm((f) => ({ ...f, logo: e.target.value }))} className="input !py-2.5 text-center text-lg" maxLength={500} />
            </div>
            <div>
              <label className="label">Открытие</label>
              <input type="time" value={form.openTime ?? '10:00'} onChange={(e) => setForm((f) => ({ ...f, openTime: e.target.value }))} className="input !py-2.5 text-[13.5px]" />
            </div>
            <div>
              <label className="label">Закрытие</label>
              <input type="time" value={form.closeTime ?? '22:00'} onChange={(e) => setForm((f) => ({ ...f, closeTime: e.target.value }))} className="input !py-2.5 text-[13.5px]" />
            </div>
            <div>
              <label className="label">Доставка, мин</label>
              <input type="number" min={5} max={240} value={form.deliveryMinutes ?? 30} onChange={(e) => setForm((f) => ({ ...f, deliveryMinutes: Number(e.target.value) }))} className="input !py-2.5 text-[13.5px]" />
            </div>
            <div>
              <label className="label">Обычная доставка, FRP$</label>
              <input type="number" min={0} value={form.deliveryFeeBase ?? 0} onChange={(e) => setForm((f) => ({ ...f, deliveryFeeBase: Number(e.target.value) }))} className="input !py-2.5 text-[13.5px]" />
            </div>
          </div>
          <div className="mt-2.5">
            <label className="label">Описание</label>
            <textarea value={form.description ?? ''} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={2} className="input resize-none text-[13.5px]" maxLength={1000} />
          </div>
          <div className="mt-2.5">
            <label className="label">Обложка (URL, необязательно)</label>
            <input value={form.cover ?? ''} onChange={(e) => setForm((f) => ({ ...f, cover: e.target.value }))} className="input !py-2.5 text-[13px]" maxLength={500} placeholder="https://…" />
          </div>
          <button onClick={save} disabled={busy === 'save'} className="btn-primary btn-sm mt-3 w-full">
            {busy === 'save' ? <Loader2 size={15} className="animate-spin" /> : <><Save size={15} /> Сохранить настройки</>}
          </button>
        </div>

        {/* Товары */}
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[15px] font-bold"><Package size={17} className="text-brand-500" /> Товары</p>
            <button onClick={() => setProdModal('new')} className="btn-primary btn-sm !py-1.5"><Plus size={14} /> Добавить</button>
          </div>
          <div className="mt-2.5 divide-y divide-ink-100/70">
            {products?.map((p) => (
              <div key={p.id} className={`flex items-center gap-2.5 py-2 ${!p.available ? 'opacity-50' : ''}`}>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-lg">
                  {isImage(p.image) ? <img src={p.image} alt="" className="h-full w-full rounded-lg object-cover" /> : emojiOf(p.image)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold">{p.name}</p>
                  <p className="text-[11.5px] text-ink-500">{money(p.price)} · {p.category}</p>
                </div>
                <button
                  onClick={async () => {
                    await api(`/stores/products/${p.id}`, { method: 'PATCH', json: { available: !p.available } }).catch(() => toast('Ошибка', 'error'));
                    reloadProducts();
                  }}
                  className={`rounded-full px-2 py-1 text-[10px] font-bold ${p.available ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'}`}
                >
                  {p.available ? 'В наличии' : 'Нет'}
                </button>
                <button onClick={() => setProdModal(p)} className="p-1 text-ink-300 hover:text-ink-700"><Pencil size={14} /></button>
                <button
                  onClick={async () => {
                    if (!confirm(`Удалить «${p.name}»?`)) return;
                    await api(`/stores/products/${p.id}`, { method: 'DELETE' }).catch(() => toast('Ошибка', 'error'));
                    reloadProducts();
                  }}
                  className="p-1 text-ink-300 hover:text-red-500"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            {!products?.length && <p className="py-3 text-center text-[12.5px] text-ink-300">Товаров пока нет</p>}
          </div>
        </div>

        <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-ink-300">
          <Info size={12} className="mt-0.5 shrink-0" /> Изменение стоимости доставки видно заказчикам мгновенно: цвет ценника подсказывает, выгодно ли сейчас заказывать.
        </p>
      </div>

      <ProductModal
        storeId={store.id}
        data={prodModal === 'new' ? null : prodModal}
        open={prodModal !== null}
        onClose={() => setProdModal(null)}
        onSaved={() => { setProdModal(null); reloadProducts(); }}
      />
    </div>
  );
}

function ProductModal({ storeId, data, open, onClose, onSaved }: { storeId: string; data: Product | null; open: boolean; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Меню');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('🍽️');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setName(data?.name ?? '');
      setPrice(data ? String(data.price) : '');
      setCategory(data?.category ?? 'Меню');
      setDescription(data?.description ?? '');
      setImage(data?.image ?? '🍽️');
    }
  }, [open, data]);

  const save = async () => {
    if (!name.trim() || !price) return toast('Заполните название и цену', 'error');
    setBusy(true);
    try {
      const json = { name: name.trim(), price: parseInt(price, 10), category, description, image };
      if (data) await api(`/stores/products/${data.id}`, { method: 'PATCH', json });
      else await api(`/stores/${storeId}/products`, { method: 'POST', json });
      toast(data ? 'Товар обновлён' : 'Товар добавлен', 'success');
      onSaved();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={data ? 'Изменить товар' : 'Новый товар'}>
      <div className="space-y-2.5">
        <div>
          <label className="label">Название</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" maxLength={100} />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="label">Цена, FRP$</label>
            <input value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" className="input" />
          </div>
          <div>
            <label className="label">Категория</label>
            <input value={category} onChange={(e) => setCategory(e.target.value)} className="input" maxLength={50} />
          </div>
        </div>
        <div>
          <label className="label">Описание</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="input resize-none" maxLength={1000} />
        </div>
        <div>
          <label className="label">Фото (эмодзи или URL)</label>
          <input value={image} onChange={(e) => setImage(e.target.value)} className="input text-center text-xl" />
        </div>
        <button onClick={save} disabled={busy} className="btn-primary w-full">
          {busy ? <Loader2 size={17} className="animate-spin" /> : data ? 'Сохранить' : 'Добавить товар'}
        </button>
      </div>
    </Modal>
  );
}
