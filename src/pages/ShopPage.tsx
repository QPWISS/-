import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { sb, rows, one } from '@/lib/api';
import { useLoad } from '@/lib/useLoad';
import { useCart } from '@/features/cart/CartContext';
import { useSettings } from '@/features/settings/useSettings';
import { money } from '@/lib/money';
import type { Product, Store } from '@/lib/types';
import { ErrorBox, Loading } from '@/components/common';
import '@/styles/auth.css';
import '@/styles/commerce.css';
import '@/styles/mare-ui.css';

export function ShopPage() {
  const { storeId = '' } = useParams();
  const cart = useCart();
  const { settings } = useSettings();
  const cur = settings?.currency ?? '$';
  const [selected, setSelected] = useState<Product | null>(null);

  const store = useLoad(
    async () => one<Store>(await sb().from('stores').select('*').eq('id', storeId).maybeSingle()),
    [storeId],
    30000,
  );
  const products = useLoad(
    async () =>
      rows<Product>(
        await sb()
          .from('products')
          .select('*')
          .eq('store_id', storeId)
          .eq('is_available', true)
          .order('sort')
          .order('name'),
      ),
    [storeId],
    30000,
  );

  const s = store.data;
  const mine = cart.storeId === storeId;

  if (store.loading) return <Loading />;
  if (!s) return <ErrorBox message={store.error ?? 'المتجر غير موجود.'} />;

  const selectedQty = selected
    ? mine
      ? (cart.lines.find((l) => l.productId === selected.id)?.qty ?? 0)
      : 0
    : 0;

  return (
    <div className="page">
      <section className="hero-banner">
        <div className="store-card__head">
          <h1 className="hero-banner__title">{s.name}</h1>
          <span className={s.is_open ? 'badge badge--ready' : 'badge badge--cancelled'}>
            {s.is_open ? 'مفتوح' : 'مغلق'}
          </span>
        </div>
        {s.description && <p className="hero-banner__sub">{s.description}</p>}
        <div style={{ marginTop: 8, fontSize: 12, color: '#dbeeff', fontWeight: 700 }}>
          🛵 التوصيل: {s.delivery_fee > 0 ? money(s.delivery_fee, cur) : 'مجاني'}
          {s.min_order > 0 ? ` · أقل طلب ${money(s.min_order, cur)}` : ''}
        </div>
        {!s.is_open && (
          <p style={{ margin: '8px 0 0', fontSize: 13, color: '#fecaca', fontWeight: 700 }}>
            المتجر مغلق حالياً. تقدر تتصفح بس ما تقدر تطلب.
          </p>
        )}
      </section>

      <ErrorBox message={products.error} />
      {(products.data ?? []).map((p) => {
        const qty = mine ? (cart.lines.find((l) => l.productId === p.id)?.qty ?? 0) : 0;
        return (
          <div key={p.id} className="product">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setSelected(p)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setSelected(p);
              }}
              style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, cursor: 'pointer' }}
            >
              {p.image_url ? (
                <img
                  src={p.image_url}
                  alt={p.name}
                  style={{ width: 68, height: 68, objectFit: 'cover', borderRadius: 12, flexShrink: 0 }}
                />
              ) : (
                <div
                  style={{
                    width: 68,
                    height: 68,
                    borderRadius: 12,
                    background: '#eef4f8',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 26,
                    flexShrink: 0,
                  }}
                >
                  🍽️
                </div>
              )}
              <div>
                <strong>{p.name}</strong>
                {p.description && (
                  <div className="auth-muted" style={{ fontSize: 13 }}>
                    {p.description}
                  </div>
                )}
                <div style={{ fontWeight: 800, color: 'var(--primary)', marginTop: 2 }}>
                  {money(p.price, cur)}
                </div>
              </div>
            </div>
            {qty > 0 ? (
              <div className="qty">
                <button type="button" onClick={() => cart.setQty(p.id, qty - 1)} aria-label="إنقاص">
                  −
                </button>
                <span>{qty}</span>
                <button
                  type="button"
                  onClick={() =>
                    cart.add({ id: s.id, name: s.name }, { id: p.id, name: p.name, price: p.price })
                  }
                  aria-label="زيادة"
                >
                  +
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="auth-btn btn-sm"
                disabled={!s.is_open}
                onClick={() =>
                  cart.add({ id: s.id, name: s.name }, { id: p.id, name: p.name, price: p.price })
                }
              >
                أضف
              </button>
            )}
          </div>
        );
      })}
      {!products.loading && (products.data ?? []).length === 0 && (
        <p className="auth-muted">ما في منتجات متوفرة.</p>
      )}

      {mine && cart.count > 0 && (
        <Link to="/cart" className="cart-bar">
          <span>عرض السلة ({cart.count})</span>
          <strong>{money(cart.subtotal, cur)}</strong>
        </Link>
      )}

      {selected && (
        <div className="sheet-backdrop" onClick={() => setSelected(null)}>
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            {selected.image_url ? (
              <img
                src={selected.image_url}
                alt={selected.name}
                style={{
                  width: '100%',
                  maxHeight: 260,
                  objectFit: 'cover',
                  borderRadius: 16,
                  display: 'block',
                  marginBottom: 12,
                }}
              />
            ) : (
              <div
                style={{
                  width: '100%',
                  height: 160,
                  borderRadius: 16,
                  background: '#eef4f8',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 56,
                  marginBottom: 12,
                }}
              >
                🍽️
              </div>
            )}
            <div className="store-card__head">
              <strong style={{ fontSize: 18 }}>{selected.name}</strong>
              <strong style={{ fontSize: 18, color: 'var(--primary)' }}>
                {money(selected.price, cur)}
              </strong>
            </div>
            {selected.description && (
              <p className="auth-muted" style={{ margin: '8px 0 14px', lineHeight: 1.7 }}>
                {selected.description}
              </p>
            )}
            <div className="row" style={{ marginTop: 12 }}>
              {selectedQty > 0 ? (
                <div className="qty">
                  <button
                    type="button"
                    onClick={() => cart.setQty(selected.id, selectedQty - 1)}
                    aria-label="إنقاص"
                  >
                    −
                  </button>
                  <span>{selectedQty}</span>
                  <button
                    type="button"
                    onClick={() =>
                      cart.add(
                        { id: s.id, name: s.name },
                        { id: selected.id, name: selected.name, price: selected.price },
                      )
                    }
                    aria-label="زيادة"
                  >
                    +
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="auth-btn"
                  disabled={!s.is_open}
                  onClick={() =>
                    cart.add(
                      { id: s.id, name: s.name },
                      { id: selected.id, name: selected.name, price: selected.price },
                    )
                  }
                >
                  أضف إلى السلة
                </button>
              )}
              <button
                type="button"
                className="auth-btn auth-btn--ghost"
                onClick={() => setSelected(null)}
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
