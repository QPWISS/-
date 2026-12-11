import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { hasRole, isAdmin, type AppRole } from '@/lib/roles';
import '@/styles/auth.css';
import '@/styles/commerce.css';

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

  const roles = account?.roles ?? [];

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
          <dd>{roles.length ? roles.map((r) => ROLE_LABELS[r]).join('، ') : '—'}</dd>
        </dl>
      ) : (
        <p className="auth-error">تعذّر تحميل بيانات الحساب.</p>
      )}

      <Link className="menu-link" to="/orders">
        📦 طلباتي
      </Link>
      <Link className="menu-link" to="/addresses">
        📍 عناوين التوصيل
      </Link>
      {(hasRole(roles, 'store_manager') || isAdmin(roles)) && (
        <Link className="menu-link" to="/store">
          🏪 لوحة المتجر
        </Link>
      )}
      {(hasRole(roles, 'driver') || isAdmin(roles)) && (
        <Link className="menu-link" to="/driver">
          🛵 لوحة السائق
        </Link>
      )}
      {isAdmin(roles) && (
        <Link className="menu-link" to="/admin">
          ⚙️ لوحة الإدارة
        </Link>
      )}
      <Link className="menu-link" to="/change-password">
        🔑 تغيير كلمة السر
      </Link>
      <Link className="menu-link" to="/status">
        🩺 حالة النظام
      </Link>
      <button type="button" className="auth-btn auth-btn--ghost" onClick={() => void onSignOut()}>
        تسجيل الخروج
      </button>
    </section>
  );
}
