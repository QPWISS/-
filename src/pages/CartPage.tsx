import { useState, type ChangeEvent } from 'react';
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
import '@/styles/mare-ui.css';

async function compressProofImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذّر قراءة صورة الإثبات.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح.'));
      img.onload = () => {
        const maxW = 900;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('تعذّر معالجة الصورة.'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function CartPage() {
  const cart = useCart();
  const { session } = useAuth();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const cur = settings?.currency ?? '$';
  const uid = session?.user.id ?? '';
  const [addrId, setAddrId] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'shamcash'>('cash');
  const [proofPreview, setProofPreview] = useState<string>('');
  const [proofError, setProofError] = useState<string>('');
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

  async function onPickProof(e: ChangeEvent<HTMLInputElement>) {
    setProofError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressProofImage(file);
      setProofPreview(dataUrl);
    } catch (err) {
      setProofError(err instanceof Error ? err.message : 'تعذّر رفع الصورة.');
    }
  }

  async function place() {
    if (!session) {
      navigate('/login');
      return;
    }
    if (!chosen) return;
    if (paymentMethod === 'shamcash' && !proofPreview) {
      setProofError('يرجى إرفاق صورة إثبات تحويل شام كاش أولاً.');
      return;
    }
    setProofError('');
    let newId = '';
    const ok = await order.run(async () => {
      const finalNotes =
        paymentMethod === 'shamcash'
          ? `[دفع شام كاش] ${notes.trim()}`.trim()
          : notes.trim() || null;

      const { data, error } = await sb().rpc('place_order', {
        p_store: cart.storeId,
        p_address: chosen,
        p_items: cart.lines.map((l) => ({ product_id: l.productId, qty: l.qty })),
        p_notes: finalNotes,
      });
      if (error) throw error;
      newId = String(data);

      const { error: payErr } = await sb().rpc('submit_order_payment', {
        p_order_id: newId,
        p_method: paymentMethod,
        p_proof_url: paymentMethod === 'shamcash' ? proofPreview : null,
      });
      if (payErr) throw payErr;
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
        <span>الإجمالي ({paymentMethod === 'shamcash' ? 'شام كاش' : 'كاش عند الاستلام'})</span>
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
          <div style={{ margin: '12px 0' }}>
            <strong style={{ display: 'block', marginBottom: 6 }}>طريقة الدفع</strong>
            <div className="row">
              <button
                type="button"
                className={paymentMethod === 'cash' ? 'auth-btn btn-sm' : 'auth-btn auth-btn--ghost btn-sm'}
                style={{ flex: 1 }}
                onClick={() => {
                  setPaymentMethod('cash');
                  setProofError('');
                }}
              >
                💵 كاش عند الاستلام
              </button>
              <button
                type="button"
                className={paymentMethod === 'shamcash' ? 'auth-btn btn-sm' : 'auth-btn auth-btn--ghost btn-sm'}
                style={{ flex: 1 }}
                onClick={() => setPaymentMethod('shamcash')}
              >
                💳 شام كاش (ShamCash)
              </button>
            </div>
          </div>

          {paymentMethod === 'shamcash' && (
            <div
              className="ad-card"
              style={{ marginBottom: 12, background: '#f8fbff' }}
            >
              <strong className="ad-card__title">الدفع عبر شام كاش (ShamCash)</strong>
              <p className="ad-card__sub">
                حوّل مبلغ <strong>{money(total, cur)}</strong> عبر شام كاش، ثم ارفع صورة إيصال التحويل هنا لتأكيد طلبك.
              </p>
              <label className="auth-label" style={{ marginTop: 8 }}>
                صورة إثبات التحويل
                <input
                  className="auth-input"
                  type="file"
                  accept="image/*"
                  onChange={(e) => void onPickProof(e)}
                />
              </label>
              {proofPreview && (
                <img
                  src={proofPreview}
                  alt="إثبات التحويل"
                  style={{
                    width: '100%',
                    maxHeight: 200,
                    objectFit: 'contain',
                    borderRadius: 10,
                    marginTop: 8,
                    border: '1px solid var(--line)',
                  }}
                />
              )}
            </div>
          )}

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
          <ErrorBox message={proofError || order.error} />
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
