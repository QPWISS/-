import { useState, type FormEvent, type ChangeEvent } from 'react';
import { sb, rows } from '@/lib/api';
import { useAction, useLoad } from '@/lib/useLoad';
import { money } from '@/lib/money';
import type { Product } from '@/lib/types';
import { ErrorBox, Loading } from '@/components/common';
import { compressImage } from '@/lib/imageCompress';

function ProductRow({
  p,
  cur,
  onChanged,
}: {
  p: Product;
  cur: string;
  onChanged: () => Promise<void>;
}) {
  const [price, setPrice] = useState(String(p.price));
  const act = useAction();

  async function patch(values: Record<string, unknown>) {
    const ok = await act.run(async () => {
      const { error } = await sb().from('products').update(values).eq('id', p.id);
      if (error) throw error;
    });
    if (ok) await onChanged();
  }

  async function remove() {
    if (!window.confirm('حذف المنتج؟')) return;
    const ok = await act.run(async () => {
      const { error } = await sb().from('products').delete().eq('id', p.id);
      if (error) throw error;
    });
    if (ok) await onChanged();
  }

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const ok = await act.run(async () => {
      const compressed = await compressImage(file);
      const fileName = `${p.id}-${Date.now()}.jpg`;

      const { error: uploadError } = await sb().storage
        .from('products')
        .upload(fileName, compressed);

      if (uploadError) throw uploadError;

      const { data } = sb().storage.from('products').getPublicUrl(fileName);
      const { error: dbError } = await sb()
        .from('products')
        .update({ image_url: data.publicUrl })
        .eq('id', p.id);

      if (dbError) throw dbError;
    });

    if (ok) await onChanged();
  }

  const n = Number(price);
  return (
    <div className="product product--col">
      <div className="store-card__head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {p.image_url && (
            <img
              src={p.image_url}
              alt={p.name}
              style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 10 }}
            />
          )}
          <strong>{p.name}</strong>
        </div>
        <span className={p.is_available ? 'badge badge--ready' : 'badge badge--cancelled'}>
          {p.is_available ? 'متوفر' : 'غير متوفر'}
        </span>
      </div>
      <div className="row">
        <input
          className="auth-input auth-ltr input-sm"
          type="number"
          min="0"
          step="0.01"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        <button
          type="button"
          className="auth-btn btn-sm"
          disabled={act.busy || !Number.isFinite(n) || n < 0 || n === p.price}
          onClick={() => void patch({ price: n })}
        >
          حفظ السعر ({money(p.price, cur)})
        </button>
        <button
          type="button"
          className="auth-btn auth-btn--ghost btn-sm"
          disabled={act.busy}
          onClick={() => void patch({ is_available: !p.is_available })}
        >
          {p.is_available ? 'إخفاء' : 'إظهار'}
        </button>
        <button
          type="button"
          className="auth-btn auth-btn--ghost btn-sm"
          disabled={act.busy}
          onClick={() => void remove()}
        >
          حذف
        </button>
        <label className="auth-btn auth-btn--ghost btn-sm" style={{ cursor: 'pointer' }}>
          {p.image_url ? 'تغيير الصورة' : 'إضافة صورة'}
          <input
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => void handleImageUpload(e)}
            disabled={act.busy}
          />
        </label>
      </div>
      <ErrorBox message={act.error} />
    </div>
  );
}

export function StoreProducts({ storeId, cur }: { storeId: string; cur: string }) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [desc, setDesc] = useState('');
  const add = useAction();
  const q = useLoad(
    async () =>
      rows<Product>(
        await sb().from('products').select('*').eq('store_id', storeId).order('sort').order('name'),
      ),
    [storeId],
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = Number(price);
    const ok = await add.run(async () => {
      if (!name.trim()) throw new Error('اكتب اسم المنتج.');
      if (!Number.isFinite(n) || n < 0) throw new Error('السعر غير صحيح.');
      const { error } = await sb()
        .from('products')
        .insert({ store_id: storeId, name: name.trim(), price: n, description: desc.trim() || null });
      if (error) throw error;
    });
    if (ok) {
      setName('');
      setPrice('');
      setDesc('');
      await q.reload();
    }
  }

  return (
    <div className="page">
      <form className="auth-card auth-form" onSubmit={(e) => void submit(e)}>
        <h2 className="auth-title">منتج جديد</h2>
        <input
          className="auth-input"
          placeholder="الاسم"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className="auth-input auth-ltr"
          placeholder="السعر"
          type="number"
          min="0"
          step="0.01"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        <input
          className="auth-input"
          placeholder="وصف (اختياري)"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />
        <ErrorBox message={add.error} />
        <button type="submit" className="auth-btn" disabled={add.busy}>
          إضافة
        </button>
      </form>
      {q.loading && <Loading />}
      <ErrorBox message={q.error} />
      {(q.data ?? []).map((p) => (
        <ProductRow key={p.id} p={p} cur={cur} onChanged={q.reload} />
      ))}
    </div>
  );
}
