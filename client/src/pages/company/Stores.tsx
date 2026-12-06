import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Store as StoreIcon, Plus, ChevronRight, Star, Clock, Loader2 } from 'lucide-react';
import { useApi, useToast } from '../../context';
import { PageHeader, Spinner, EmptyState, Modal, DeliveryFee } from '../../components/ui';
import { api, emojiOf, isImage, money } from '../../lib';
import type { Store } from '../../types';

export default function CompanyStores() {
  const { toast } = useToast();
  const { data: stores, loading, reload } = useApi<Store[]>('/stores/company/mine');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [logo, setLogo] = useState('🏪');
  const [category, setCategory] = useState('Разное');
  const [description, setDescription] = useState('');
  const [fee, setFee] = useState('99');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (!name.trim()) return toast('Введите название', 'error');
    setBusy(true);
    try {
      await api('/stores', {
        method: 'POST',
        json: {
          name: name.trim(),
          logo,
          category,
          description: description.trim(),
          deliveryFeeBase: parseInt(fee || '0', 10),
        },
      });
      toast('Магазин создан', 'success');
      setOpen(false);
      setName('');
      reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-6">
      <PageHeader
        title="Мои магазины"
        subtitle={stores ? `${stores.length} точек` : undefined}
        right={<button onClick={() => setOpen(true)} className="btn-primary btn-sm !py-2"><Plus size={15} /> Новый</button>}
      />
      <div className="space-y-2.5 px-4 pt-1">
        {loading ? (
          <Spinner />
        ) : !stores?.length ? (
          <EmptyState icon={<StoreIcon size={26} />} title="Магазинов пока нет" text="Создайте первый магазин, добавьте товары и начните принимать заказы." action={<button onClick={() => setOpen(true)} className="btn-primary btn-sm">Создать магазин</button>} />
        ) : (
          stores.map((s) => (
            <Link key={s.id} to={`/company/stores/${s.id}`} className="card flex items-center gap-3 p-3.5 active:scale-[.995] transition">
              <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-brand-50 text-3xl">
                {isImage(s.logo) ? <img src={s.logo} alt="" className="h-full w-full object-cover" /> : emojiOf(s.logo)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[15px] font-bold">{s.name}</p>
                  {!s.open && <span className="badge bg-red-50 text-red-600">закрыт</span>}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-ink-500">
                  <span className="flex items-center gap-0.5"><Star size={11} className="text-emerald-600" fill="currentColor" /> {s.rating.toFixed(1)}</span>
                  <span className="flex items-center gap-1"><StoreIcon size={11} /> {s._count?.products ?? 0} товаров</span>
                  <DeliveryFee current={s.deliveryFee} base={s.deliveryFeeBase} size="sm" />
                </div>
                {s.category && <p className="mt-0.5 text-[11px] text-ink-300">{s.category}</p>}
              </div>
              <ChevronRight size={17} className="shrink-0 text-ink-300" />
            </Link>
          ))
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Новый магазин">
        <div className="space-y-2.5">
          <div>
            <label className="label">Название</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="input" maxLength={80} placeholder="Например, Coffee Point" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="label">Логотип (эмодзи)</label>
              <input value={logo} onChange={(e) => setLogo(e.target.value)} className="input text-center text-xl" maxLength={10} />
            </div>
            <div>
              <label className="label">Категория</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="input">
                {['Бургеры', 'Кофе', 'Продукты', 'Пицца', 'Суши', 'Десерты', 'Разное'].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Описание</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="input resize-none" maxLength={1000} />
          </div>
          <div>
            <label className="label">Обычная стоимость доставки, FRP$</label>
            <input value={fee} onChange={(e) => setFee(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" className="input" />
          </div>
          <button onClick={create} disabled={busy} className="btn-primary w-full">
            {busy ? <Loader2 size={17} className="animate-spin" /> : 'Создать магазин'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
