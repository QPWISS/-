import { useState } from 'react';
import { sb, rows, setOrderStatus } from '@/lib/api';
import { useAction, useLoad } from '@/lib/useLoad';
import { fmtTime, money } from '@/lib/money';
import { STATUS_LABELS, type Order, type OrderStatus } from '@/lib/types';
import { ErrorBox, Loading, StatusBadge } from '@/components/common';

function Row({ o, cur, onChanged }: { o: Order; cur: string; onChanged: () => Promise<void> }) {
  const [status, setStatus] = useState<OrderStatus>(o.status);
  const act = useAction();

  async function apply() {
    const ok = await act.run(() => setOrderStatus(o.id, status));
    if (ok) await onChanged();
  }

  return (
    <section className="auth-card">
      <div className="store-card__head">
        <strong>
          #{o.order_no} · {o.stores?.name ?? 'متجر'}
        </strong>
        <StatusBadge status={o.status} />
      </div>
      <small className="auth-muted">
        {fmtTime(o.created_at)} · {o.customer_name} · {o.customer_phone} · {money(o.total, cur)}
      </small>
      <div className="row">
        <select
          className="auth-input input-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value as OrderStatus)}
        >
          {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="auth-btn btn-sm"
          disabled={act.busy || status === o.status}
          onClick={() => void apply()}
        >
          تطبيق
        </button>
      </div>
      <ErrorBox message={act.error} />
    </section>
  );
}

export function AdminOrders({ cur }: { cur: string }) {
  const q = useLoad(
    async () =>
      rows<Order>(
        await sb()
          .from('orders')
          .select('*, stores(name, phone)')
          .order('created_at', { ascending: false })
          .limit(50),
      ),
    [],
    15000,
  );
  return (
    <div className="page">
      {q.loading && <Loading />}
      <ErrorBox message={q.error} />
      {(q.data ?? []).map((o) => (
        <Row key={o.id} o={o} cur={cur} onChanged={q.reload} />
      ))}
      {!q.loading && (q.data ?? []).length === 0 && <p className="auth-muted">ما في طلبات.</p>}
    </div>
  );
}
