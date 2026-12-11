import { sb, rows, setOrderStatus } from '@/lib/api';
import { useAction, useLoad } from '@/lib/useLoad';
import { fmtTime, money } from '@/lib/money';
import type { Order, OrderStatus } from '@/lib/types';
import { ErrorBox, ItemsList, Loading, StatusBadge } from '@/components/common';

interface Step {
  to: OrderStatus;
  label: string;
  ghost?: boolean;
}

const NEXT: Partial<Record<OrderStatus, Step[]>> = {
  pending: [
    { to: 'accepted', label: 'قبول' },
    { to: 'rejected', label: 'رفض', ghost: true },
  ],
  accepted: [
    { to: 'preparing', label: 'بدء التحضير' },
    { to: 'ready', label: 'جاهز', ghost: true },
  ],
  preparing: [{ to: 'ready', label: 'جاهز للاستلام' }],
};

export function StoreOrders({ storeId, cur }: { storeId: string; cur: string }) {
  const act = useAction();
  const q = useLoad(
    async () =>
      rows<Order>(
        await sb()
          .from('orders')
          .select('*, order_items(*)')
          .eq('store_id', storeId)
          .in('status', ['pending', 'accepted', 'preparing', 'ready'])
          .order('created_at', { ascending: true }),
      ),
    [storeId],
    8000,
  );

  async function move(id: string, to: OrderStatus) {
    const ok = await act.run(() => setOrderStatus(id, to));
    if (ok) await q.reload();
  }

  return (
    <div className="page">
      {q.loading && <Loading />}
      <ErrorBox message={q.error ?? act.error} />
      {(q.data ?? []).map((o) => (
        <section key={o.id} className="auth-card">
          <div className="store-card__head">
            <strong>
              #{o.order_no} · {o.customer_name}
            </strong>
            <StatusBadge status={o.status} />
          </div>
          <small className="auth-muted">
            {fmtTime(o.created_at)} · {money(o.items_total, cur)}
          </small>
          <ItemsList items={o.order_items ?? []} />
          {o.notes && <p className="auth-muted">ملاحظة: {o.notes}</p>}
          <div className="row">
            {(NEXT[o.status] ?? []).map((s) => (
              <button
                key={s.to}
                type="button"
                className={s.ghost ? 'auth-btn auth-btn--ghost btn-sm' : 'auth-btn btn-sm'}
                disabled={act.busy}
                onClick={() => void move(o.id, s.to)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </section>
      ))}
      {!q.loading && (q.data ?? []).length === 0 && (
        <p className="auth-muted">ما في طلبات جارية.</p>
      )}
    </div>
  );
}
