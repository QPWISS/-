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

interface AdItem {
  id: string;
  title: string;
  subtitle: string;
  link_url: string | null;
}

interface PharmacyItem {
  id: string;
  name: string;
  phone: string;
  address: string;
}

export function HomePage() {
  const { settings } = useSettings();
  const cur = settings?.currency ?? '$';
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState('');

  const ads = useLoad(
    async () =>
      rows<AdItem>(
        await sb()
          .from('ads')
          .select('id, title, subtitle, link_url')
          .eq('is_active', true)
          .order('sort')
          .order('created_at', { ascending: false })
          .limit(5),
      ),
    [],
  );

  const dutyPharmacies = useLoad(
    async () =>
      rows<PharmacyItem>(
        await sb()
          .from('pharmacies')
          .select('id, name, phone, address')
          .eq('is_active', true)
          .eq('is_on_duty', true)
          .order('name'),
      ),
    [],
  );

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
      {(ads.data ?? []).map((ad) => (
        <div
          key={ad.id}
          className="auth-card"
          style={{
            background: 'linear-gradient(135deg, #003366, #1a528a)',
            color: '#fff',
          }}
        >
          <strong style={{ fontSize: 16 }}>📢 {ad.title}</strong>
          {ad.subtitle && <p style={{ margin: '4px 0 0', opacity: 0.9, fontSize: 13 }}>{ad.subtitle}</p>}
          {ad.link_url && (
            <a
              href={ad.link_url}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: '#99ccff', fontSize: 13, display: 'inline-block', marginTop: 6 }}
            >
              افتح الرابط ←
            </a>
          )}
        </div>
      ))}

      {(dutyPharmacies.data ?? []).length > 0 && (
        <section className="auth-card" style={{ borderRight: '4px solid #16a34a' }}>
          <strong style={{ display: 'block', marginBottom: 6 }}>💊 الصيدليات المناوبة اليوم</strong>
          {(dutyPharmacies.data ?? []).map((p) => (
            <div key={p.id} className="store-card__head" style={{ marginTop: 4 }}>
              <span>
                {p.name}
                {p.address ? ` · ${p.address}` : ''}
              </span>
              {p.phone && (
                <a className="auth-link auth-ltr" href={`tel:${p.phone}`}>
                  {p.phone}
                </a>
              )}
            </div>
          ))}
        </section>
      )}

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
