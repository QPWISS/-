import { useState } from 'react';
import { Link } from 'react-router-dom';
import { sb, rows } from '@/lib/api';
import { useLoad } from '@/lib/useLoad';
import { useSettings } from '@/features/settings/useSettings';
import { money } from '@/lib/money';
import type { Category, Store } from '@/lib/types';
import { ErrorBox, Loading } from '@/components/common';
import '@/styles/auth.css';
import '@/styles/commerce.css';

export function HomePage() {
  const { settings } = useSettings();
  const cur = settings?.currency ?? '$';
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const cats = useLoad(
    async () =>
      rows<Category>(
        await sb().from('categories').select('*').eq('is_active', true).order('sort').order('name'),
      ),
    [],
  );
  const stores = useLoad(
    async () =>
      rows<Store>(
        await sb().from('stores').select('*').eq('is_active', true).order('sort').order('name'),
      ),
    [],
    30000,
  );

  const list = (stores.data ?? []).filter(
    (s) => (!cat || s.category_id === cat) && s.name.includes(q.trim()),
  );

  return (
    <div className="page">
      <input
        className="auth-input"
        type="search"
        placeholder="ابحث عن متجر…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="chips">
        <button
          type="button"
          className={cat === null ? 'chip chip--active' : 'chip'}
          onClick={() => setCat(null)}
        >
          الكل
        </button>
        {(cats.data ?? []).map((c) => (
          <button
            key={c.id}
            type="button"
            className={cat === c.id ? 'chip chip--active' : 'chip'}
            onClick={() => setCat(c.id)}
          >
            {c.name}
          </button>
        ))}
      </div>
      {stores.loading && <Loading />}
      <ErrorBox message={stores.error} />
      {list.map((s) => (
        <Link key={s.id} to={`/shop/${s.id}`} className="store-card">
          <div className="store-card__head">
            <strong>{s.name}</strong>
            <span className={s.is_open ? 'badge badge--ready' : 'badge badge--cancelled'}>
              {s.is_open ? 'مفتوح' : 'مغلق'}
            </span>
          </div>
          {s.description && <p className="auth-muted">{s.description}</p>}
          <small className="auth-muted">
            التوصيل: {s.delivery_fee > 0 ? money(s.delivery_fee, cur) : 'مجاني'}
            {s.min_order > 0 ? ` · أقل طلب ${money(s.min_order, cur)}` : ''}
          </small>
        </Link>
      ))}
      {!stores.loading && list.length === 0 && <p className="auth-muted">ما في متاجر حالياً.</p>}
    </div>
  );
}
