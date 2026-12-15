import { useParams } from 'react-router-dom';
import { useSettings } from '@/features/settings/useSettings';
import { sb, one } from '@/lib/api';
import { useOrdersRealtime } from '@/lib/realtime';
import { useAction, useLoad } from '@/lib/useLoad';
import { fmtTime, money } from '@/lib/money';
import { viewLink } from '@/lib/geo';
import { STATUS_LABELS, STATUS_STEPS, type Order } from '@/lib/types';
import { ErrorBox, ItemsList, Loading, StatusBadge } from '@/components/common';
import '@/styles/auth.css';
import '@/styles/commerce.css';
import '@/styles/mare-ui.css';

interface PaymentRow {
  order_id: string;
  method: string;
  proof_url: string | null;
  status: string;
}

const PAY_STATUS_AR: Record<string, string> = {
  pending: 'بانتظار مراجعة الإدارة',
  approved: 'تم تأكيد الدفع ✓',
  rejected: 'تم رفض الإثبات',
};

export function OrderPage() {
  const { orderId = '' } = useParams();
  const { settings } = useSettings();
  const cur = settings?.currency ?? '$';
  const act = useAction();

  const q = useLoad(
    async () =>
      one<Order>(
        await sb()
          .from('orders')
          .select('*, stores(name, phone), order_items(*), order_events(*)')
          .eq('id', orderId)
          .maybeSingle(),
      ),
    [orderId],
    15000,
  );

  const payQ = useLoad(
    async () =>
      one<PaymentRow>(
        await sb().from('order_payments').select('*').eq('order_id', orderId).maybeSingle(),
      ),
    [orderId],
    15000,
  );

  useOrdersRealtime(async () => {
    await q.reload();
    await payQ.reload();
  }, false);

  if (q.loading) return <Loading />;
  const o = q.data;
  if (!o) return <ErrorBox message={q.error ?? 'الطلب غير موجود.'} />;

  const failed = o.status === 'cancelled' || o.status === 'rejected';
  const current = STATUS_STEPS.indexOf(o.status);
  const events = o.order_events ?? [];
  const timeOf = (s: string): string => {
    const e = events.find((ev) => ev.status === s);
    return e ? fmtTime(e.created_at) : '';
  };

  const pay = payQ.data;
  const isShamCash = pay?.method === 'shamcash';

  async function cancel() {
    if (!window.confirm('هل أنت متأكد من إلغاء الطلب؟')) return;
    const ok = await act.run(async () => {
      const { error } = await sb().rpc('cancel_my_order', { p_order_id: orderId });
      if (error) throw error;
    });
    if (ok) await q.reload();
  }

  return (
    <section className="auth-card">
      <div className="store-card__head">
        <h1 className="auth-title">طلب #{o.order_no}</h1>
        <StatusBadge status={o.status} />
      </div>
      <p className="auth-muted">
        {o.stores?.name ?? 'متجر'} · {fmtTime(o.created_at)}
      </p>

      {failed ? (
        <p className="auth-error">
          {STATUS_LABELS[o.status]}
          {o.cancel_reason ? `: ${o.cancel_reason}` : ''}
        </p>
      ) : (
        <ol className="timeline">
          {STATUS_STEPS.map((s, i) => (
            <li key={s} className={i < current ? 'done' : i === current ? 'current' : ''}>
              <span>{STATUS_LABELS[s]}</span>
              <small>{timeOf(s)}</small>
            </li>
          ))}
        </ol>
      )}

      <ItemsList items={o.order_items ?? []} />
      <div className="sum">
        <span>المنتجات</span>
        <span>{money(o.items_total, cur)}</span>
      </div>
      <div className="sum">
        <span>التوصيل</span>
        <span>{o.delivery_fee > 0 ? money(o.delivery_fee, cur) : 'مجاني'}</span>
      </div>
      <div className="sum sum--total">
        <span>
          الإجمالي (
          {isShamCash
            ? `شام كاش · ${PAY_STATUS_AR[pay.status] ?? pay.status}`
            : o.payment_status === 'paid'
              ? 'مدفوع'
              : 'كاش عند الاستلام'}
          )
        </span>
        <span>{money(o.total, cur)}</span>
      </div>

      {isShamCash && pay.proof_url && (
        <div className="ad-card" style={{ marginTop: 10 }}>
          <strong className="ad-card__title">💳 إثبات دفع شام كاش</strong>
          <p className="ad-card__sub">{PAY_STATUS_AR[pay.status] ?? pay.status}</p>
          <img
            src={pay.proof_url}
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
        </div>
      )}

      <p className="auth-muted" style={{ marginTop: 10 }}>
        التوصيل إلى: {o.address_details || 'الموقع على الخريطة'}{' '}
        <a className="auth-link" href={viewLink(o)} target="_blank" rel="noopener noreferrer">
          عرض
        </a>
      </p>
      {o.stores?.phone && (
        <a className="auth-link" href={`tel:${o.stores.phone}`}>
          📞 اتصل بالمتجر
        </a>
      )}
      <ErrorBox message={act.error} />
      {o.status === 'pending' && (
        <button
          type="button"
          className="auth-btn auth-btn--ghost"
          disabled={act.busy}
          onClick={() => void cancel()}
        >
          إلغاء الطلب
        </button>
      )}
    </section>
  );
}
