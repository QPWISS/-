import { useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { sb, rows } from '@/lib/api';
import { logAudit } from '@/lib/audit';
import { useAction, useLoad } from '@/lib/useLoad';
import { money } from '@/lib/money';
import { ErrorBox, Loading } from '@/components/common';

interface DriverShift {
  driver_id: string;
  driver_name: string;
  driver_phone: string;
  is_online: boolean;
}

interface LedgerRow {
  id: string;
  driver_id: string;
  driver_name: string | null;
  amount: number;
  entry_type: string;
  note: string | null;
  created_at: string;
}

export function AdminDrivers({ cur }: { cur: string }) {
  const { account } = useAuth();
  const actorName = account?.fullName || account?.phone || 'مدير النظام';
  const [settleInputs, setSettleInputs] = useState<Record<string, string>>({});
  const act = useAction();

  const shiftsQ = useLoad(
    async () =>
      rows<DriverShift>(
        await sb()
          .from('driver_shifts')
          .select('driver_id, driver_name, driver_phone, is_online')
          .order('is_online', { ascending: false }),
      ),
    [],
    15000,
  );

  const ledgerQ = useLoad(
    async () =>
      rows<LedgerRow>(
        await sb()
          .from('driver_ledger')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(300),
      ),
    [],
    15000,
  );

  const shifts = shiftsQ.data ?? [];
  const ledger = ledgerQ.data ?? [];

  const balanceMap = new Map<string, number>();
  for (const row of ledger) {
    balanceMap.set(row.driver_id, (balanceMap.get(row.driver_id) ?? 0) + Number(row.amount || 0));
  }

  async function settle(d: DriverShift) {
    const raw = settleInputs[d.driver_id] ?? String(balanceMap.get(d.driver_id) ?? 0);
    const amount = Number(raw);
    const ok = await act.run(async () => {
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('اكتب مبلغ تسوية صحيح أكبر من صفر.');
      }
      const { error } = await sb().rpc('settle_driver_wallet', {
        p_driver_id: d.driver_id,
        p_driver_name: d.driver_name || d.driver_phone,
        p_amount: amount,
        p_note: 'تسوية حساب من الإدارة',
      });
      if (error) throw error;

      await logAudit({
        actorName,
        action: 'settle_driver',
        entityType: 'driver_ledger',
        entityId: d.driver_phone || d.driver_id,
        details: { driver_name: d.driver_name, amount },
      });
    });
    if (ok) {
      setSettleInputs((prev) => ({ ...prev, [d.driver_id]: '' }));
      await ledgerQ.reload();
    }
  }

  return (
    <section className="page">
      <div className="auth-card">
        <div className="store-card__head">
          <h2 className="auth-title" style={{ margin: 0 }}>السائقون والمحفظة</h2>
          <button
            type="button"
            className="auth-btn auth-btn--ghost btn-sm"
            onClick={() => {
              void shiftsQ.reload();
              void ledgerQ.reload();
            }}
          >
            تحديث
          </button>
        </div>
        <p className="auth-muted" style={{ marginTop: 6 }}>
          يظهر هنا السائقون الذين فعّلوا الوردية مع رصيد الكاش بذمّة كل سائق.
        </p>
      </div>

      {(shiftsQ.loading || ledgerQ.loading) && <Loading />}
      <ErrorBox message={shiftsQ.error ?? ledgerQ.error ?? act.error} />

      {!shiftsQ.loading && shifts.length === 0 && (
        <p className="auth-muted">لم يقم أي سائق بتفعيل الوردية بعد.</p>
      )}

      {shifts.map((d) => {
        const bal = balanceMap.get(d.driver_id) ?? 0;
        const val = settleInputs[d.driver_id] ?? (bal > 0 ? String(bal) : '');
        return (
          <div key={d.driver_id} className="auth-card">
            <div className="store-card__head">
              <strong>
                {d.is_online ? '🟢' : '⚪'} {d.driver_name || 'سائق'}
              </strong>
              <span className="auth-ltr">{d.driver_phone}</span>
            </div>
            <div className="sum sum--total" style={{ margin: '8px 0' }}>
              <span>الكاش بذمّة السائق</span>
              <span>{money(bal, cur)}</span>
            </div>
            <div className="row">
              <input
                className="auth-input auth-ltr input-sm"
                type="number"
                min="0"
                step="0.01"
                placeholder="مبلغ التسوية"
                value={val}
                onChange={(e) =>
                  setSettleInputs((prev) => ({ ...prev, [d.driver_id]: e.target.value }))
                }
              />
              <button
                type="button"
                className="auth-btn btn-sm"
                disabled={act.busy || !val || Number(val) <= 0}
                onClick={() => void settle(d)}
              >
                تسوية الحساب
              </button>
            </div>
          </div>
        );
      })}
    </section>
  );
}
