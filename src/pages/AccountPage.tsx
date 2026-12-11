import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import type { AppRole } from '@/lib/roles';
import '@/styles/auth.css';

const ROLE_LABELS: Record<AppRole, string> = {
  customer: 'زبون',
  driver: 'سائق',
  store_manager: 'مدير متجر',
  admin: 'مدير',
  super_admin: 'المدير العام',
};

export function AccountPage() {
  const { account, signOut } = useAuth();
  const navigate = useNavigate();

  async function onSignOut() {
    await signOut();
    navigate('/login', { replace: true });
  }

  return (
    <section className="auth-card">
      <h1 className="auth-title">حسابي</h1>
      {account ? (
        <dl className="auth-info">
          <dt>الاسم</dt>
          <dd>{account.fullName || '—'}</dd>
          <dt>رقم الهاتف</dt>
          <dd className="auth-ltr">{account.phone || '—'}</dd>
          <dt>الصلاحيات</dt>
          <dd>
            {account.roles.length
              ? account.roles.map((r) => ROLE_LABELS[r]).join('، ')
              : '—'}
          </dd>
        </dl>
      ) : (
        <p className="auth-error">
          تعذّر تحميل بيانات الحساب. تأكد أن سكربت Supabase (الخطوة 2) انفّذ.
        </p>
      )}
      <Link className="auth-link" to="/change-password">
        تغيير كلمة السر
      </Link>
      <button className="auth-btn auth-btn--ghost" type="button" onClick={onSignOut}>
        تسجيل الخروج
      </button>
    </section>
  );
}
