import { useState, type FormEvent } from 'react';
import { sb, rows } from '@/lib/api';
import { normalizePhone } from '@/lib/phone';
import { useAction, useLoad } from '@/lib/useLoad';
import type { Category, Store } from '@/lib/types';
import { ErrorBox, Loading } from '@/components/common';

function StoreRow({ s, onChanged }: { s: Store; onChanged: () => Promise<void> }) {
  const [fee, setFee] = useState(String(s.delivery_fee));
  const [min, setMin] = useState(String(s.min_order));
  const [phone, setPhone] = useState('');
  const act = useAction();

  async function patch(values: Record<string, unknown>) {
    const ok = await act.run(async () => {
      const { error } = await sb().from('stores').update(values).eq('id', s.id);
      if (error) throw error;
    });
    if (ok) await onChanged();
  }

  async function staff(add: boolean) {
    const p = normalizePhone(phone);
    const ok = await act.run(async () => {
      if (!p) throw new Error('رقم الهاتف غير صحيح.');
      const { error } = await sb().rpc('admin_set_store_staff', {
        p_store: s.id,
        p_phone: p,
        p_add: add,
      });
      if (error) throw error;
    });
    if (ok) setPhone('');
  }

  const f = Number(fee);
  const m = Number(min);
  return (
    <section className="auth-card">
      <div className="store-card__head">
        <strong>{s.name}</strong>
        <span className={s.is_active ? 'badge badge--ready' : 'badge badge--cancelled'}>
          {s.is_active ? 'مفعّل' : 'موقوف'}
        </span>
      </div>
      <div className="row">
        <label className="auth-label">
          رسوم التوصيل
          <input
            className="auth-input auth-ltr input-sm"
            type="number"
            min="0"
            step="0.01"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
          />
        </label>
        <label className="auth-label">
          أقل طلب
          <input
            className="auth-input auth-ltr input-sm"
            type="number"
            min="0"
            step="0.01"
            value={min}
            onChange={(e) => setMin(e.target.value)}
          />
        </label>
      </div>
      <div className="row">
        <button
          type="button"
          className="auth-btn btn-sm"
          disabled={act.busy || !(f >= 0) || !(m >= 0)}
          onClick={() => void patch({ delivery_fee: f, min_order: m })}
        >
          حفظ
        </button>
        <button
          type="button"
          className="auth-btn auth-btn--ghost btn-sm"
          disabled={act.busy}
          onClick={() => void patch({ is_active: !s.is_active })}
        >
          {s.is_active ? 'إيقاف المتجر' : 'تفعيل المتجر'}
        </button>
        <button
          type="button"
          className="auth-btn auth-btn--ghost btn-sm"
          disabled={act.busy}
          onClick={() => void patch({ is_open: !s.is_open })}
        >
          {s.is_open ? 'إغلاق' : 'فتح'}
        </button>
      </div>
      <label className="auth-label">
        مدير المتجر (رقم هاتف مسجّل)
        <input
          className="auth-input auth-ltr"
          type="tel"
          placeholder="0991234567"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </label>
      <div className="row">
        <button
          type="button"
          className="auth-btn btn-sm"
          disabled={act.busy || !phone}
          onClick={() => void staff(true)}
        >
          ربط بالمتجر
        </button>
        <button
          type="button"
          className="auth-btn auth-btn--ghost btn-sm"
          disabled={act.busy || !phone}
          onClick={() => void staff(false)}
        >
          فك الربط
        </button>
      </div>
      <ErrorBox message={act.error} />
    </section>
  );
}

export function AdminStores() {
  const [name, setName] = useState('');
  const [cat, setCat] = useState('');
  const [fee, setFee] = useState('0');
  const act = useAction();
  const cats = useLoad(async () => rows<Category>(await sb().from('categories').select('*').order('sort')), []);
  const q = useLoad(async () => rows<Store>(await sb().from('stores').select('*').order('created_at')), []);

  async function add(e: FormEvent) {
    e.preventDefault();
    const ok = await act.run(async () => {
      if (!name.trim()) throw new Error('اكتب اسم المتجر.');
      const { error } = await sb()
        .from('stores')
        .insert({ name: name.trim(), category_id: cat || null, delivery_fee: Number(fee) || 0 });
      if (error) throw error;
    });
    if (ok) {
      setName('');
      await q.reload();
    }
  }

  return (
    <div className="page">
      <form className="auth-card auth-form" onSubmit={(e) => void add(e)}>
        <h2 className="auth-title">متجر جديد</h2>
        <input
          className="auth-input"
          placeholder="اسم المتجر"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <select className="auth-input" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">بدون قسم</option>
          {(cats.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          className="auth-input auth-ltr"
          type="number"
          min="0"
          step="0.01"
          placeholder="رسوم التوصيل"
          value={fee}
          onChange={(e) => setFee(e.target.value)}
        />
        <ErrorBox message={act.error} />
        <button type="submit" className="auth-btn" disabled={act.busy}>
          إضافة المتجر
        </button>
      </form>
      {q.loading && <Loading />}
      <ErrorBox message={q.error} />
      {(q.data ?? []).map((s) => (
        <StoreRow key={s.id} s={s} onChanged={q.reload} />
      ))}
    </div>
  );
}
