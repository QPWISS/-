import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useSettings } from '@/features/settings/useSettings';
import { sb, rows } from '@/lib/api';
import { useLoad } from '@/lib/useLoad';
import { fmtTime, money } from '@/lib/money';
import type { Order } from '@/lib/types';
import { ErrorBox, Loading, StatusBadge } from '@/components/common';
import '@/styles/auth.css';
import '@/styles/commerce.css';

export function OrdersPage() {
  const { session } = useAuth();
  const uid = session?.user.id ?? '';
  const { settings } = useSettings();
  const cur = settings?.currency ?? '$';
  const list = useLoad(
    async () =>
      rows<Order>(
        await sb()
          .from('orders')
          .select('*, stores(name, phone)')
          .eq('customer_id', uid)
          .order('created_at', { ascending: false })
          .limit(50),
      ),
    [uid],
    15000,
  );

  return (
    <div className="page">
      <h1 className="auth-title">طلباتي</h1>
      {list.loading && <Loading />}
      <ErrorBox message={list.error} />
      {(list.data ?? []).map((o) => (
        <Link key={o.id} to={`/orders/${o.id}`} className="store-card">
          <div className="store-card__head">
            <strong>
              #{o.order_no} · {o.stores?.name ?? 'متجر'}
            </strong>
            <StatusBadge status={o.status} />
          </div>
          <small className="auth-muted">
            {fmtTime(o.created_at)} · {money(o.total, cur)}
          </small>
        </Link>
      ))}
      {!list.loading && (list.data ?? []).length === 0 && (
        <p className="auth-muted">ما عندك طلبات بعد.</p>
      )}
    </div>
  );
}
