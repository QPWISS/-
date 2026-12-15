import { useState, type FormEvent } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { sb } from '@/lib/api';
import { logAudit } from '@/lib/audit';
import { normalizePhone } from '@/lib/phone';
import { isSuperAdmin, type AppRole } from '@/lib/roles';
import { useAction } from '@/lib/useLoad';
import { ErrorBox } from '@/components/common';

interface FoundUser {
  id: string;
  full_name: string;
  phone: string;
  blocked: boolean;
  roles: string[];
}

const ROLE_BUTTONS: Array<{ role: AppRole; label: string; superOnly: boolean }> = [
  { role: 'driver', label: 'سائق', superOnly: false },
  { role: 'store_manager', label: 'مدير متجر', superOnly: false },
  { role: 'admin', label: 'مدير', superOnly: true },
];

const ROLE_AR: Record<string, string> = {
  customer: 'زبون',
  driver: 'سائق',
  store_manager: 'مدير متجر',
  admin: 'مدير',
  super_admin: 'المدير العام',
};

export function AdminUsers() {
  const { account } = useAuth();
  const superAdmin = account ? isSuperAdmin(account.roles) : false;
  const actorName = account?.fullName || account?.phone || 'مدير النظام';
  const [phone, setPhone] = useState('');
  const [user, setUser] = useState<FoundUser | null | undefined>(undefined);
  const act = useAction();

  async function find(p: string) {
    const { data, error } = await sb().rpc('admin_find_user', { p_phone: p });
    if (error) throw error;
    setUser((data ?? null) as FoundUser | null);
  }

  async function search(e: FormEvent) {
    e.preventDefault();
    await act.run(async () => {
      const p = normalizePhone(phone);
      if (!p) throw new Error('رقم الهاتف غير صحيح.');
      await find(p);
    });
  }

  async function setRole(role: AppRole, grant: boolean) {
    if (!user) return;
    await act.run(async () => {
      if (role === 'driver') {
        if (grant) {
          // السائق فقط تنشال عنه صفة الزبون
          if (user.roles.includes('customer')) {
            await sb().rpc('admin_set_role', {
              p_phone: user.phone,
              p_role: 'customer',
              p_grant: false,
            });
          }
          const { error } = await sb().rpc('admin_set_role', {
            p_phone: user.phone,
            p_role: 'driver',
            p_grant: true,
          });
          if (error) throw error;
        } else {
          const { error } = await sb().rpc('admin_set_role', {
            p_phone: user.phone,
            p_role: 'driver',
            p_grant: false,
          });
          if (error) throw error;
          await sb().rpc('admin_set_role', {
            p_phone: user.phone,
            p_role: 'customer',
            p_grant: true,
          });
        }
      } else {
        const { error } = await sb().rpc('admin_set_role', {
          p_phone: user.phone,
          p_role: role,
          p_grant: grant,
        });
        if (error) throw error;
      }

      await logAudit({
        actorName,
        action: 'update_role',
        entityType: 'users',
        entityId: user.phone,
        details: { user_name: user.full_name, role, grant },
      });
      await find(user.phone);
    });
  }

  async function setBlocked(blocked: boolean) {
    if (!user) return;
    await act.run(async () => {
      const { error } = await sb().rpc('admin_set_blocked', {
        p_phone: user.phone,
        p_blocked: blocked,
      });
      if (error) throw error;
      await logAudit({
        actorName,
        action: 'update_user_block',
        entityType: 'users',
        entityId: user.phone,
        details: { user_name: user.full_name, blocked },
      });
      await find(user.phone);
    });
  }

  return (
    <div className="page">
      <form className="auth-card auth-form" onSubmit={(e) => void search(e)}>
        <label className="auth-label">
          رقم هاتف المستخدم
          <input
            className="auth-input auth-ltr"
            type="tel"
            placeholder="0991234567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <button type="submit" className="auth-btn" disabled={act.busy}>
          بحث
        </button>
      </form>
      <ErrorBox message={act.error} />
      {user === null && <p className="auth-muted">ما في مستخدم بهذا الرقم.</p>}
      {user && (
        <section className="auth-card">
          <strong>{user.full_name}</strong>
          <span className="auth-ltr">{user.phone}</span>
          <p className="auth-muted">
            الصلاحيات: {user.roles.map((r) => ROLE_AR[r] ?? r).join('، ') || 'زبون'}
          </p>
          {user.blocked && <p className="auth-error">الحساب موقوف.</p>}
          <div className="row">
            {ROLE_BUTTONS.map((r) => {
              const has = user.roles.includes(r.role);
              return (
                <button
                  key={r.role}
                  type="button"
                  className={has ? 'auth-btn btn-sm' : 'auth-btn auth-btn--ghost btn-sm'}
                  disabled={act.busy || (r.superOnly && !superAdmin)}
                  onClick={() => void setRole(r.role, !has)}
                >
                  {has ? `إزالة: ${r.label}` : `منح: ${r.label}`}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="auth-btn auth-btn--ghost"
            disabled={act.busy}
            onClick={() => void setBlocked(!user.blocked)}
          >
            {user.blocked ? 'إلغاء الحظر' : 'حظر الحساب'}
          </button>
        </section>
      )}
    </div>
  );
}
