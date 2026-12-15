import { useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { sb, rows, setOrderStatus } from '@/lib/api';
import { logAudit } from '@/lib/audit';
import { normalizePhone } from '@/lib/phone';
import { useAction, useLoad } from '@/lib/useLoad';
import { fmtTime, money } from '@/lib/money';
import { STATUS_LABELS, type Order, type OrderStatus } from '@/lib/types';
import { ErrorBox, Loading, StatusBadge } from '@/components/common';

interface FoundDriver {
  id: string;
  full_name: string;
  phone: string;
  blocked: boolean;
  roles: string[];
}

function Row({
  o,
  cur,
  actorName,
  onChanged,
}: {
  o: Order;
  cur: string;
  actorName: string;
  onChanged: () => Promise<void>;
}) {
  const [status, setStatus] = useState<OrderStatus>(o.status);
  const [driverPhone, setDriverPhone] = useState('');
  const [assignedMsg, setAssignedMsg] = useState('');
  const act = useAction();

  async function apply() {
    setAssignedMsg('');
    const ok = await act.run(async () => {
      await setOrderStatus(o.id, status);
      await logAudit({
        actorName,
        action: 'update_order',
        entityType: 'orders',
        entityId: String(o.order_no),
        details: { from: o.status, to: status },
      });
    });
    if (ok) await onChanged();
  }

  async function assignDriver() {
    setAssignedMsg('');
    const ok = await act.run(async () => {
      const p = normalizePhone(driverPhone);
      if (!p) throw new Error('اكتب رقم هاتف السائق بشكل صحيح.');
      const { data, error: findErr } = await sb().rpc('admin_find_user', { p_phone: p });
      if (findErr) throw findErr;
      const found = (data ?? null) as FoundDriver | null;
      if (!found) throw new Error('ما في مستخدم بهذا الرقم.');
      if (!found.roles.includes('driver')) throw new Error('هذا المستخدم ما عنده صلاحية سائق.');
      if (found.blocked) throw new Error('حساب السائق موقوف.');

      const { error: assignErr } = await sb().rpc('admin_assign_driver', {
        p_order_id: o.id,
        p_driver_id: found.id,
      });
      if (assignErr) throw assignErr;

      await logAudit({
        actorName,
        action: 'assign_driver',
        entityType: 'orders',
        entityId: String(o.order_no),
        details: { driver_name: found.full_name, driver_phone: found.phone },
      });
      setAssignedMsg(`تم تعيين السائق: ${found.full_name} ✓`);
      setDriverPhone('');
    });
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
      <div className="row" style={{ marginTop: 8 }}>
        <input
          className="auth-input auth-ltr input-sm"
          type="tel"
          placeholder="رقم هاتف السائق..."
          value={driverPhone}
          onChange={(e) => setDriverPhone(e.target.value)}
        />
        <button
          type="button"
          className="auth-btn auth-btn--ghost btn-sm"
          disabled={act.busy || !driverPhone.trim()}
          onClick={() => void assignDriver()}
        >
          تعيين سائق
        </button>
      </div>
      {assignedMsg && <small className="auth-muted">{assignedMsg}</small>}
      <ErrorBox message={act.error} />
    </section>
  );
}

export function AdminOrders({ cur }: { cur: string }) {
  const { account } = useAuth();
  const actorName = account?.fullName || account?.phone || 'مدير النظام';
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
        <Row key={o.id} o={o} cur={cur} actorName={actorName} onChanged={q.reload} />
      ))}
      {!q.loading && (q.data ?? []).length === 0 && <p className="auth-muted">ما في طلبات.</p>}
    </div>
  );
}
