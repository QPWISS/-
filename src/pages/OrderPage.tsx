import { useParams } from 'react-router-dom';
import { useSettings } from '@/features/settings/useSettings';
import { sb, one, setOrderStatus } from '@/lib/api';
import { useAction, useLoad } from '@/lib/useLoad';
import { fmtTime, money } from '@/lib/money';
import { viewLink } from '@/lib/geo';
import { STATUS_LABELS, STATUS_STEPS, type Order } from '@/lib/types';
import { ErrorBox, ItemsList, Loading, StatusBadge } from '@/components/common';
import '@/styles/auth.css';
import '@/styles/commerce.css';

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
    8000,
  );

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

  async function cancel() {
    if (!window.confirm('إلغاء الطلب؟')) return;
    const ok = await act.run(() => setOrderStatus(orderId, 'cancelled'));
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
            <li
              key={s}
              className={i < current ? 'done' : i === current ? 'current' : ''}
            >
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
        <span>الإجمالي ({o.payment_status === 'paid' ? 'مدفوع' : 'دفع عند الاستلام'})</span>
        <span>{money(o.total, cur)}</span>
      </div>

      <p className="auth-muted">
        التوصيل إلى: {o.address_details || 'الموقع على الخريطة'}{' '}
        <a className="auth-link" href={viewLink(o)} target="_blank" rel="noopener noreferrer">
          عرض
        </a>
      </p>
      {o.stores?.phone && (
        <a className="auth-link" href={`tel:${o.stores.phone}`}>
          اتصل بالمتجر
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
