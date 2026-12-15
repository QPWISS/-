import type { ReactNode } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { useSettings } from '@/features/settings/useSettings';
import { sb, rows, setOrderStatus } from '@/lib/api';
import { logAudit } from '@/lib/audit';
import { useAction, useLoad } from '@/lib/useLoad';
import { fmtTime, money } from '@/lib/money';
import { directionsLink } from '@/lib/geo';
import type { Order } from '@/lib/types';
import { ErrorBox, ItemsList, Loading } from '@/components/common';
import '@/styles/auth.css';
import '@/styles/commerce.css';

function Card({
  o,
  cur,
  children,
}: {
  o: Order;
  cur: string;
  children: ReactNode;
}) {
  return (
    <section className="auth-card">
      <div className="store-card__head">
        <strong>
          #{o.order_no} · {o.stores?.name ?? 'متجر'}
        </strong>
        <span className={o.address_source === 'gps' ? 'badge badge--ready' : 'badge badge--pending'}>
          {o.address_source === 'gps' ? 'GPS' : 'موقع يدوي'}
        </span>
      </div>
      <small className="auth-muted">{fmtTime(o.created_at)}</small>
      <ItemsList items={o.order_items ?? []} />
      <p>
        الزبون: {o.customer_name}{' '}
        <a className="auth-link" href={`tel:${o.customer_phone}`}>
          {o.customer_phone}
        </a>
      </p>
      {o.address_details && <p className="auth-muted">{o.address_details}</p>}
      <div className="sum sum--total">
        <span>المطلوب من الزبون (كاش)</span>
        <span>{money(o.total, cur)}</span>
      </div>
      <a
        className="auth-btn auth-btn--ghost"
        href={directionsLink(o)}
        target="_blank"
        rel="noopener noreferrer"
      >
        🧭 افتح بخرائط غوغل
      </a>
      {children}
    </section>
  );
}

export function DriverPage() {
  const { session, account } = useAuth();
  const uid = session?.user.id ?? '';
  const { settings } = useSettings();
  const cur = settings?.currency ?? '$';
  const act = useAction();

  const available = useLoad(
    async () =>
      rows<Order>(
        await sb()
          .from('orders')
          .select('*, stores(name, phone), order_items(*)')
          .eq('status', 'ready')
          .is('driver_id', null)
          .order('created_at', { ascending: true }),
      ),
    [],
    8000,
  );
  const mine = useLoad(
    async () =>
      rows<Order>(
        await sb()
          .from('orders')
          .select('*, stores(name, phone), order_items(*)')
          .in('status', ['ready', 'on_the_way'])
          .eq('driver_id', uid)
          .order('created_at', { ascending: true }),
      ),
    [uid],
    8000,
  );

  async function move(o: Order, to: 'on_the_way' | 'delivered') {
    const ok = await act.run(async () => {
      await setOrderStatus(o.id, to);
      await logAudit({
        actorName: account?.fullName || account?.phone || 'سائق',
        action: to === 'on_the_way' ? 'driver_pickup' : 'driver_deliver',
        entityType: 'orders',
        entityId: String(o.order_no),
        details: { order_id: o.id, to },
      });
    });
    if (ok) {
      await available.reload();
      await mine.reload();
    }
  }

  return (
    <div className="page">
      <h1 className="auth-title">لوحة السائق</h1>
      <ErrorBox message={available.error ?? mine.error ?? act.error} />
      <h2 className="auth-muted">طلباتي الحالية</h2>
      {mine.loading && <Loading />}
      {(mine.data ?? []).map((o) => (
        <Card key={o.id} o={o} cur={cur}>
          {o.status === 'ready' ? (
            <button
              type="button"
              className="auth-btn"
              disabled={act.busy}
              onClick={() => void move(o, 'on_the_way')}
            >
              استلمت الطلب (مُعيّن لك)
            </button>
          ) : (
            <button
              type="button"
              className="auth-btn"
              disabled={act.busy}
              onClick={() => void move(o, 'delivered')}
            >
              تم التسليم واستلمت المبلغ
            </button>
          )}
        </Card>
      ))}
      {!mine.loading && (mine.data ?? []).length === 0 && (
        <p className="auth-muted">ما عندك طلب بالطريق.</p>
      )}
      <h2 className="auth-muted">طلبات جاهزة للاستلام</h2>
      {available.loading && <Loading />}
      {(available.data ?? []).map((o) => (
        <Card key={o.id} o={o} cur={cur}>
          <button
            type="button"
            className="auth-btn"
            disabled={act.busy}
            onClick={() => void move(o, 'on_the_way')}
          >
            استلمت الطلب
          </button>
        </Card>
      ))}
      {!available.loading && (available.data ?? []).length === 0 && (
        <p className="auth-muted">ما في طلبات جاهزة حالياً.</p>
      )}
    </div>
  );
}
