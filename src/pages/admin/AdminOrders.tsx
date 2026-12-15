import { useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { sb, rows, setOrderStatus } from '@/lib/api';
import { logAudit } from '@/lib/audit';
import { useOrdersRealtime } from '@/lib/realtime';
import { useAction, useLoad } from '@/lib/useLoad';
import { fmtTime, money } from '@/lib/money';
import { STATUS_LABELS, type Order, type OrderStatus } from '@/lib/types';
import { ErrorBox, Loading, StatusBadge } from '@/components/common';

interface DriverOption {
  driver_id: string;
  driver_name: string;
  driver_phone: string;
  is_online: boolean;
}

interface PaymentRow {
  order_id: string;
  method: string;
  proof_url: string | null;
  status: string;
}

const PAY_BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: 'شام كاش · قيد المراجعة', cls: 'badge badge--pending' },
  approved: { label: 'شام كاش · مؤكد ✓', cls: 'badge badge--ready' },
  rejected: { label: 'شام كاش · مرفوض', cls: 'badge badge--cancelled' },
};

function Row({
  o,
  cur,
  actorName,
  drivers,
  payment,
  onOpenProof,
  onChanged,
}: {
  o: Order;
  cur: string;
  actorName: string;
  drivers: DriverOption[];
  payment?: PaymentRow;
  onOpenProof: (url: string) => void;
  onChanged: () => Promise<void>;
}) {
  const [status, setStatus] = useState<OrderStatus>(o.status);
  const [selectedDriver, setSelectedDriver] = useState(o.driver_id ?? '');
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
    if (!selectedDriver) return;
    setAssignedMsg('');
    const drv = drivers.find((d) => d.driver_id === selectedDriver);
    const ok = await act.run(async () => {
      const { error: assignErr } = await sb().rpc('admin_assign_driver', {
        p_order_id: o.id,
        p_driver_id: selectedDriver,
      });
      if (assignErr) throw assignErr;

      await logAudit({
        actorName,
        action: 'assign_driver',
        entityType: 'orders',
        entityId: String(o.order_no),
        details: {
          driver_name: drv?.driver_name ?? selectedDriver,
          driver_phone: drv?.driver_phone ?? '',
        },
      });
      setAssignedMsg(`تم تعيين السائق: ${drv?.driver_name ?? '✓'}`);
    });
    if (ok) await onChanged();
  }

  async function reviewPay(nextStatus: 'approved' | 'rejected') {
    const ok = await act.run(async () => {
      const { error } = await sb().rpc('admin_review_payment', {
        p_order_id: o.id,
        p_status: nextStatus,
      });
      if (error) throw error;
      await logAudit({
        actorName,
        action: 'review_shamcash',
        entityType: 'order_payments',
        entityId: String(o.order_no),
        details: { status: nextStatus },
      });
    });
    if (ok) await onChanged();
  }

  const isShamCash = payment?.method === 'shamcash';
  const payBadge = isShamCash ? PAY_BADGE[payment.status] : null;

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

      {isShamCash && payBadge && (
        <div
          style={{
            marginTop: 8,
            padding: 8,
            borderRadius: 10,
            background: '#f8fbff',
            border: '1px solid #d5e6f7',
          }}
        >
          <div className="store-card__head">
            <span className={payBadge.cls}>{payBadge.label}</span>
            {payment.proof_url && (
              <button
                type="button"
                className="auth-btn auth-btn--ghost btn-sm"
                onClick={() => onOpenProof(payment.proof_url!)}
              >
                عرض الإيصال 🖼️
              </button>
            )}
          </div>
          {payment.status === 'pending' && (
            <div className="row" style={{ marginTop: 8 }}>
              <button
                type="button"
                className="auth-btn btn-sm"
                disabled={act.busy}
                onClick={() => void reviewPay('approved')}
              >
                تأكيد الدفع ✓
              </button>
              <button
                type="button"
                className="auth-btn auth-btn--ghost btn-sm"
                disabled={act.busy}
                onClick={() => void reviewPay('rejected')}
              >
                رفض الإيصال
              </button>
            </div>
          )}
        </div>
      )}

      <div className="row" style={{ marginTop: 8 }}>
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
        <select
          className="auth-input input-sm"
          value={selectedDriver}
          onChange={(e) => setSelectedDriver(e.target.value)}
        >
          <option value="">
            {drivers.length > 0 ? 'اختر سائقاً...' : 'لا يوجد سائقون مسجّلون بالوردية بعد'}
          </option>
          {drivers.map((d) => (
            <option key={d.driver_id} value={d.driver_id}>
              {d.is_online ? '🟢' : '⚪'} {d.driver_name || d.driver_phone}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="auth-btn auth-btn--ghost btn-sm"
          disabled={act.busy || !selectedDriver || selectedDriver === o.driver_id}
          onClick={() => void assignDriver()}
        >
          تعيين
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
  const [proofModal, setProofModal] = useState<string | null>(null);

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
    20000,
  );
  const driversQ = useLoad(
    async () =>
      rows<DriverOption>(
        await sb()
          .from('driver_shifts')
          .select('driver_id, driver_name, driver_phone, is_online')
          .order('is_online', { ascending: false })
          .order('updated_at', { ascending: false }),
      ),
    [],
    20000,
  );
  const paymentsQ = useLoad(
    async () =>
      rows<PaymentRow>(
        await sb()
          .from('order_payments')
          .select('order_id, method, proof_url, status')
          .order('created_at', { ascending: false })
          .limit(100),
      ),
    [],
    20000,
  );

  useOrdersRealtime(async () => {
    await q.reload();
    await paymentsQ.reload();
  }, true);

  const payMap = new Map<string, PaymentRow>();
  for (const p of paymentsQ.data ?? []) {
    payMap.set(p.order_id, p);
  }

  async function reloadAll() {
    await q.reload();
    await paymentsQ.reload();
  }

  return (
    <div className="page">
      {q.loading && <Loading />}
      <ErrorBox message={q.error ?? driversQ.error} />
      {(q.data ?? []).map((o) => (
        <Row
          key={o.id}
          o={o}
          cur={cur}
          actorName={actorName}
          drivers={driversQ.data ?? []}
          payment={payMap.get(o.id)}
          onOpenProof={setProofModal}
          onChanged={reloadAll}
        />
      ))}
      {!q.loading && (q.data ?? []).length === 0 && <p className="auth-muted">ما في طلبات.</p>}

      {proofModal && (
        <div className="sheet-backdrop" onClick={() => setProofModal(null)}>
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <strong style={{ display: 'block', marginBottom: 10 }}>إيصال تحويل شام كاش</strong>
            <img
              src={proofModal}
              alt="إيصال التحويل"
              style={{ width: '100%', maxHeight: '65dvh', objectFit: 'contain', borderRadius: 12 }}
            />
            <button
              type="button"
              className="auth-btn auth-btn--ghost"
              style={{ marginTop: 12 }}
              onClick={() => setProofModal(null)}
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
