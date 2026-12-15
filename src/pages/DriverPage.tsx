import { useEffect, type ReactNode } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { useSettings } from '@/features/settings/useSettings';
import { sb, rows, setOrderStatus } from '@/lib/api';
import { logAudit } from '@/lib/audit';
import { playBeep, useOrdersRealtime } from '@/lib/realtime';
import { useAction, useLoad } from '@/lib/useLoad';
import { fmtTime, money } from '@/lib/money';
import { directionsLink } from '@/lib/geo';
import type { Order } from '@/lib/types';
import { ErrorBox, ItemsList, Loading } from '@/components/common';
import '@/styles/auth.css';
import '@/styles/commerce.css';

interface ShiftRow {
  driver_id: string;
  is_online: boolean;
}

interface LedgerRow {
  id: string;
  amount: number;
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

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
  const driverName = account?.fullName || account?.phone || 'سائق';
  const driverPhone = account?.phone || '';
  const { settings } = useSettings();
  const cur = settings?.currency ?? '$';
  const act = useAction();

  const shiftQ = useLoad(
    async () => {
      if (!uid) return false;
      const list = rows<ShiftRow>(
        await sb().from('driver_shifts').select('driver_id, is_online').eq('driver_id', uid),
      );
      return list[0]?.is_online ?? false;
    },
    [uid],
  );

  const walletQ = useLoad(
    async () => {
      if (!uid) return 0;
      const list = rows<LedgerRow>(
        await sb().from('driver_ledger').select('id, amount').eq('driver_id', uid),
      );
      return list.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    },
    [uid],
    15000,
  );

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
    15000,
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
    15000,
  );

  useOrdersRealtime(async () => {
    await available.reload();
    await mine.reload();
  }, true);

  const isOnline = shiftQ.data ?? false;
  const balance = walletQ.data ?? 0;

  // منع إطفاء الشاشة (WakeLock) أثناء تفعيل الوردية
  useEffect(() => {
    let sentinel: WakeLockSentinelLike | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (isOnline && nav.wakeLock) {
      nav.wakeLock
        .request('screen')
        .then((s) => {
          sentinel = s;
        })
        .catch(() => {
          // تجاهل إذا لم يدعم الجهاز WakeLock
        });
    }
    return () => {
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [isOnline]);

  async function toggleShift() {
    const next = !isOnline;
    if (next) playBeep();
    const ok = await act.run(async () => {
      const { error } = await sb().rpc('set_driver_shift', {
        p_on: next,
        p_name: driverName,
        p_phone: driverPhone,
      });
      if (error) throw error;
    });
    if (ok) await shiftQ.reload();
  }

  async function move(o: Order, to: 'on_the_way' | 'delivered') {
    const ok = await act.run(async () => {
      await setOrderStatus(o.id, to);
      if (to === 'delivered') {
        const { error: cashErr } = await sb().rpc('record_driver_cash', {
          p_order_id: o.id,
          p_order_no: o.order_no,
          p_amount: o.total,
          p_driver_name: driverName,
        });
        if (cashErr) throw cashErr;
      }
      await logAudit({
        actorName: driverName,
        action: to === 'on_the_way' ? 'driver_pickup' : 'driver_deliver',
        entityType: 'orders',
        entityId: String(o.order_no),
        details: { order_id: o.id, to, total: o.total },
      });
    });
    if (ok) {
      await available.reload();
      await mine.reload();
      await walletQ.reload();
    }
  }

  return (
    <div className="page">
      <h1 className="auth-title">لوحة السائق</h1>

      <section className="auth-card">
        <div className="store-card__head">
          <div>
            <strong>حالة الوردية</strong>
            <div className="auth-muted" style={{ fontSize: 13 }}>
              {isOnline ? '🟢 متصل — الشاشة مفعّلة للطلبات' : '⚪ غير متصل — خارج الوردية'}
            </div>
          </div>
          <button
            type="button"
            className={isOnline ? 'auth-btn auth-btn--ghost btn-sm' : 'auth-btn btn-sm'}
            disabled={act.busy || shiftQ.loading}
            onClick={() => void toggleShift()}
          >
            {isOnline ? 'إنهاء الوردية' : 'بدء الوردية'}
          </button>
        </div>
        <div className="sum sum--total" style={{ marginTop: 10 }}>
          <span>رصيد الكاش بذمتك</span>
          <span>{money(balance, cur)}</span>
        </div>
      </section>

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
