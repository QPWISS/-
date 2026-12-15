import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { sb, rows } from '@/lib/api';
import { hasRole, isAdmin, type AppRole } from '@/lib/roles';
import { useAction, useLoad } from '@/lib/useLoad';
import { fmtTime } from '@/lib/money';
import { ErrorBox } from '@/components/common';
import '@/styles/auth.css';
import '@/styles/commerce.css';

const ROLE_LABELS: Record<AppRole, string> = {
  customer: 'زبون',
  driver: 'سائق',
  store_manager: 'مدير متجر',
  admin: 'مدير',
  super_admin: 'المدير العام',
};

interface MyTicket {
  id: string;
  subject: string;
  message: string;
  status: string;
  admin_reply: string | null;
  created_at: string;
}

export function AccountPage() {
  const { session, account, signOut } = useAuth();
  const uid = session?.user.id ?? '';
  const navigate = useNavigate();
  const [showSupport, setShowSupport] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const act = useAction();

  const myTickets = useLoad(
    async () => {
      if (!uid) return [];
      return rows<MyTicket>(
        await sb()
          .from('tickets')
          .select('id, subject, message, status, admin_reply, created_at')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
          .limit(20),
      );
    },
    [uid],
  );

  async function onSignOut() {
    await signOut();
    navigate('/login', { replace: true });
  }

  async function sendTicket(e: FormEvent) {
    e.preventDefault();
    setSent(false);
    const ok = await act.run(async () => {
      if (!subject.trim() || !message.trim()) {
        throw new Error('اكتب عنوان الشكوى وتفاصيلها.');
      }
      const { error } = await sb().from('tickets').insert({
        user_name: account?.fullName || '',
        user_phone: account?.phone || '',
        subject: subject.trim(),
        message: message.trim(),
      });
      if (error) throw error;
      setSubject('');
      setMessage('');
      setSent(true);
    });
    if (ok) await myTickets.reload();
  }

  const roles = account?.roles ?? [];
  const admin = isAdmin(roles);
  const driver = hasRole(roles, 'driver');
  const storeManager = hasRole(roles, 'store_manager');
  const driverOnly = !admin && driver;

  const displayRoles: AppRole[] = driverOnly ? ['driver'] : roles;

  return (
    <div className="page">
      <section className="auth-card">
        <h1 className="auth-title">حسابي</h1>
        {account ? (
          <dl className="auth-info">
            <dt>الاسم</dt>
            <dd>{account.fullName || '—'}</dd>
            <dt>رقم الهاتف</dt>
            <dd className="auth-ltr">{account.phone || '—'}</dd>
            <dt>الصلاحيات</dt>
            <dd>{displayRoles.length ? displayRoles.map((r) => ROLE_LABELS[r]).join('، ') : 'زبون'}</dd>
          </dl>
        ) : (
          <p className="auth-error">تعذّر تحميل بيانات الحساب.</p>
        )}

        {!driverOnly && (
          <>
            <Link className="menu-link" to="/orders">
              📦 طلباتي
            </Link>
            <Link className="menu-link" to="/addresses">
              📍 عناوين التوصيل
            </Link>
          </>
        )}
        {(storeManager || admin) && (
          <Link className="menu-link" to="/store">
            🏪 لوحة المتجر
          </Link>
        )}
        {(driver || admin) && (
          <Link className="menu-link" to="/driver">
            🛵 لوحة السائق
          </Link>
        )}
        {admin && (
          <Link className="menu-link" to="/admin">
            ⚙️ لوحة الإدارة
          </Link>
        )}
        {!driverOnly && (
          <button
            type="button"
            className="menu-link"
            style={{ width: '100%', textAlign: 'right', background: 'none', border: 'none', cursor: 'pointer' }}
            onClick={() => setShowSupport((v) => !v)}
          >
            💬 الشكاوى والدعم {showSupport ? '▲' : '▼'}
          </button>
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

      {!driverOnly && showSupport && (
        <section className="auth-card">
          <h2 className="auth-title" style={{ margin: 0 }}>الشكاوى والدعم</h2>
          <form className="auth-form" style={{ marginTop: 10 }} onSubmit={(e) => void sendTicket(e)}>
            <input
              className="auth-input"
              placeholder="عنوان الشكوى أو الاستفسار..."
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
            <textarea
              className="auth-input"
              rows={3}
              placeholder="اكتب التفاصيل هنا..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <ErrorBox message={act.error} />
            {sent && <p className="auth-muted">تم إرسال رسالتك للإدارة ✓</p>}
            <button type="submit" className="auth-btn" disabled={act.busy}>
              إرسال
            </button>
          </form>

          {(myTickets.data ?? []).length > 0 && (
            <div style={{ marginTop: 14 }}>
              <strong style={{ display: 'block', marginBottom: 6 }}>تذاكري السابقة</strong>
              {(myTickets.data ?? []).map((t) => (
                <div key={t.id} className="product product--col" style={{ marginBottom: 8 }}>
                  <div className="store-card__head">
                    <strong>{t.subject}</strong>
                    <span className={t.status === 'resolved' ? 'badge badge--ready' : 'badge badge--pending'}>
                      {t.status === 'resolved' ? 'تم الرد' : 'قيد المتابعة'}
                    </span>
                  </div>
                  <small className="auth-muted">{fmtTime(t.created_at)}</small>
                  <p style={{ margin: '4px 0' }}>{t.message}</p>
                  {t.admin_reply && (
                    <div
                      style={{
                        background: 'rgba(0, 51, 102, 0.08)',
                        padding: '6px 8px',
                        borderRadius: 8,
                        fontSize: 13,
                      }}
                    >
                      <strong>رد الإدارة:</strong> {t.admin_reply}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
