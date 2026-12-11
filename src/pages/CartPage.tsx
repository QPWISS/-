import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useCart } from '@/features/cart/CartContext';
import { useSettings } from '@/features/settings/useSettings';
import { sb, rows, one } from '@/lib/api';
import { useAction, useLoad } from '@/lib/useLoad';
import { money } from '@/lib/money';
import type { Address, Store } from '@/lib/types';
import { ErrorBox } from '@/components/common';
import '@/styles/auth.css';
import '@/styles/commerce.css';

export function CartPage() {
  const cart = useCart();
  const { session } = useAuth();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const cur = settings?.currency ?? '$';
  const uid = session?.user.id ?? '';
  const [addrId, setAddrId] = useState('');
  const [notes, setNotes] = useState('');
  const order = useAction();

  const store = useLoad(
    async () =>
      cart.storeId
        ? one<Store>(await sb().from('stores').select('*').eq('id', cart.storeId).maybeSingle())
        : null,
    [cart.storeId],
  );
  const addrs = useLoad(
    async () =>
      uid
        ? rows<Address>(
            await sb()
              .from('customer_addresses')
              .select('*')
              .eq('customer_id', uid)
              .order('created_at', { ascending: false }),
          )
        : [],
    [uid],
  );

  if (cart.lines.length === 0) {
    return (
      <section className="auth-card">
        <h1 className="auth-title">السلة</h1>
        <p className="auth-muted">السلة فاضية.</p>
        <Link className="auth-btn" to="/">
          تصفّح المتاجر
        </Link>
      </section>
    );
  }

  const fee = store.data?.delivery_fee ?? 0;
  const total = cart.subtotal + fee;
  const list = addrs.data ?? [];
  const chosen = addrId || list[0]?.id || '';

  async function place() {
    if (!session) {
      navigate('/login');
      return;
    }
    if (!chosen) return;
    let newId = '';
    const ok = await order.run(async () => {
      const { data, error } = await sb().rpc('place_order', {
        p_store: cart.storeId,
        p_address: chosen,
        p_items: cart.lines.map((l) => ({ product_id: l.productId, qty: l.qty })),
        p_notes: notes.trim() || null,
      });
      if (error) throw error;
      newId = String(data);
    });
    if (ok) {
      cart.clear();
      navigate(`/orders/${newId}`, { replace: true });
    }
  }

  return (
    <section className="auth-card">
      <h1 className="auth-title">السلة · {cart.storeName}</h1>
      {cart.lines.map((l) => (
        <div key={l.productId} className="product">
          <div>
            <strong>{l.name}</strong>
            <div>{money(l.price * l.qty, cur)}</div>
          </div>
          <div className="qty">
            <button type="button" onClick={() => cart.setQty(l.productId, l.qty - 1)}>
              −
            </button>
            <span>{l.qty}</span>
            <button type="button" onClick={() => cart.setQty(l.productId, l.qty + 1)}>
              +
            </button>
          </div>
        </div>
      ))}

      <div className="sum">
        <span>المنتجات</span>
        <span>{money(cart.subtotal, cur)}</span>
      </div>
      <div className="sum">
        <span>التوصيل</span>
        <span>{fee > 0 ? money(fee, cur) : 'مجاني'}</span>
      </div>
      <div className="sum sum--total">
        <span>الإجمالي (دفع عند الاستلام)</span>
        <span>{money(total, cur)}</span>
      </div>

      {!session ? (
        <Link className="auth-btn" to="/login">
          سجّل الدخول لإكمال الطلب
        </Link>
      ) : list.length === 0 ? (
        <>
          <p className="auth-error">لازم تضيف عنوان توصيل أولاً.</p>
          <Link className="auth-btn" to="/addresses">
            إضافة عنوان على الخريطة
          </Link>
        </>
      ) : (
        <>
          <label className="auth-label">
            عنوان التوصيل
            <select
              className="auth-input"
              value={chosen}
              onChange={(e) => setAddrId(e.target.value)}
            >
              {list.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.details || 'بدون تفاصيل'} {a.source === 'manual' ? '(يدوي)' : ''}
                </option>
              ))}
            </select>
          </label>
          <Link className="auth-link" to="/addresses">
            إدارة العناوين
          </Link>
          <label className="auth-label">
            ملاحظات (اختياري)
            <input
              className="auth-input"
              type="text"
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          <ErrorBox message={order.error} />
          <button
            type="button"
            className="auth-btn"
            disabled={order.busy}
            onClick={() => void place()}
          >
            {order.busy ? 'جارٍ إرسال الطلب…' : 'تأكيد الطلب'}
          </button>
        </>
      )}
      <button type="button" className="auth-btn auth-btn--ghost" onClick={cart.clear}>
        تفريغ السلة
      </button>
    </section>
  );
}
