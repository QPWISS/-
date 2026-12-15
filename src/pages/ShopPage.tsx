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

export function ShopPage() {
  const { storeId = '' } = useParams();
  const cart = useCart();
  const { settings } = useSettings();
  const cur = settings?.currency ?? '$';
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

  return (
    <div className="page">
      <section className="auth-card">
        <div className="store-card__head">
          <h1 className="auth-title">{s.name}</h1>
          <span className={s.is_open ? 'badge badge--ready' : 'badge badge--cancelled'}>
            {s.is_open ? 'مفتوح' : 'مغلق'}
          </span>
        </div>
        {s.description && <p className="auth-muted">{s.description}</p>}
        <small className="auth-muted">
          التوصيل: {s.delivery_fee > 0 ? money(s.delivery_fee, cur) : 'مجاني'}
          {s.min_order > 0 ? ` · أقل طلب ${money(s.min_order, cur)}` : ''}
        </small>
        {!s.is_open && <p className="auth-error">المتجر مغلق حالياً. تقدر تتصفح بس ما تقدر تطلب.</p>}
      </section>

      <ErrorBox message={products.error} />
      {(products.data ?? []).map((p) => {
        const qty = mine ? (cart.lines.find((l) => l.productId === p.id)?.qty ?? 0) : 0;
        return (
          <div key={p.id} className="product">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {p.image_url && <img src={p.image_url} alt={p.name} style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 10, flexShrink: 0 }} />}
            <div>
              <strong>{p.name}</strong>
              {p.description && <div className="auth-muted">{p.description}</div>}
              <div>{money(p.price, cur)}</div>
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
    </div>
  );
}
