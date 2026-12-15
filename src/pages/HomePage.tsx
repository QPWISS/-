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
import '@/styles/mare-ui.css';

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

function categoryIcon(name: string): string {
  const n = name.trim();
  if (n.includes('مطعم') || n.includes('مطاعم') || n.includes('أكل') || n.includes('طعام')) return '🍔';
  if (n.includes('صيدل') || n.includes('دواء')) return '💊';
  if (n.includes('سوبر') || n.includes('ماركت') || n.includes('بقالية') || n.includes('غذائ')) return '🛒';
  if (n.includes('خضار') || n.includes('فواكه')) return '🥬';
  if (n.includes('حلو') || n.includes('كيك') || n.includes('معجن')) return '🍰';
  if (n.includes('قهوة') || n.includes('كافيه') || n.includes('مشروب')) return '☕';
  if (n.includes('لحم') || n.includes('فروج') || n.includes('دجاج')) return '🍗';
  if (n.includes('مخبز') || n.includes('خبز') || n.includes('فرن')) return '🥖';
  return '🏪';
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

  const activeCatName = (cats.data ?? []).find((c) => c.id === cat)?.name ?? null;
  const list = (stores.data ?? []).filter(
    (s) => (!cat || s.category_id === cat) && s.name.includes(q.trim()),
  );

  return (
    <div className="page">
      <section className="hero-banner">
        <h2 className="hero-banner__title">أهلاً بك في اتصل نصل</h2>
        <p className="hero-banner__sub">
          اطلب من متاجر ومطاعم وصيدليات مارع، والتوصيل لعند باب بيتك بأسرع وقت.
        </p>
      </section>

      {(ads.data ?? []).map((ad) => (
        <div key={ad.id} className="ad-card">
          <strong className="ad-card__title">📢 {ad.title}</strong>
          {ad.subtitle && <p className="ad-card__sub">{ad.subtitle}</p>}
          {ad.link_url && (
            <a
              href={ad.link_url}
              target="_blank"
              rel="noopener noreferrer"
              className="ad-card__link"
            >
              افتح العرض ←
            </a>
          )}
        </div>
      ))}

      {(dutyPharmacies.data ?? []).length > 0 && (
        <section className="duty-card">
          <div className="duty-card__head">
            <span>💊 الصيدليات المناوبة اليوم</span>
          </div>
          {(dutyPharmacies.data ?? []).map((p) => (
            <div key={p.id} className="duty-card__item">
              <div>
                <strong>{p.name}</strong>
                {p.address && <div className="auth-muted" style={{ fontSize: 12 }}>{p.address}</div>}
              </div>
              {p.phone && (
                <a className="duty-card__call auth-ltr" href={`tel:${p.phone}`}>
                  📞 اتصال
                </a>
              )}
            </div>
          ))}
        </section>
      )}

      <input
        className="auth-input"
        type="search"
        placeholder="🔍 ابحث عن متجر أو مطعم…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      <div className="sec-title">
        <span>الأقسام</span>
        {cat && (
          <button
            type="button"
            className="auth-btn auth-btn--ghost btn-sm"
            onClick={() => setCat(null)}
          >
            عرض الكل
          </button>
        )}
      </div>

      <div className="cat-grid">
        <button
          type="button"
          className={cat === null ? 'cat-tile cat-tile--active' : 'cat-tile'}
          onClick={() => setCat(null)}
        >
          <span className="cat-tile__icon" aria-hidden="true">✨</span>
          <span className="cat-tile__name">كل المتاجر</span>
        </button>
        {(cats.data ?? []).map((c) => (
          <button
            key={c.id}
            type="button"
            className={cat === c.id ? 'cat-tile cat-tile--active' : 'cat-tile'}
            onClick={() => setCat(c.id)}
          >
            <span className="cat-tile__icon" aria-hidden="true">{categoryIcon(c.name)}</span>
            <span className="cat-tile__name">{c.name}</span>
          </button>
        ))}
      </div>

      <div className="sec-title">
        <span>{activeCatName ? `متاجر قسم: ${activeCatName}` : 'المتاجر المتاحة'}</span>
        <small className="auth-muted">{list.length} متجر</small>
      </div>

      {stores.loading && <Loading />}
      <ErrorBox message={stores.error} />

      {list.map((s) => (
        <Link key={s.id} to={`/shop/${s.id}`} className="store-item">
          <div className="store-item__top">
            <strong className="store-item__name">{s.name}</strong>
            <span className={s.is_open ? 'badge badge--ready' : 'badge badge--cancelled'}>
              {s.is_open ? 'مفتوح' : 'مغلق'}
            </span>
          </div>
          {s.description && <p className="store-item__desc">{s.description}</p>}
          <div className="store-item__meta">
            <span>🛵 التوصيل: {s.delivery_fee > 0 ? money(s.delivery_fee, cur) : 'مجاني'}</span>
            {s.min_order > 0 && <span>• أقل طلب: {money(s.min_order, cur)}</span>}
          </div>
        </Link>
      ))}
      {!stores.loading && list.length === 0 && (
        <p className="auth-muted">ما في متاجر مطابقة حالياً.</p>
      )}
    </div>
  );
}
