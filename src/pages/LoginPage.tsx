import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useSupportWhatsapp } from '@/features/auth/useSupportWhatsapp';
import '@/styles/auth.css';

export function LoginPage() {
  const { loading, session, signIn } = useAuth();
  const navigate = useNavigate();
  const whatsapp = useSupportWhatsapp();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!loading && session) return <Navigate to="/account" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = await signIn(phone, password);
    setBusy(false);
    if (err) setError(err);
    else navigate('/account', { replace: true });
  }

  const forgotText = encodeURIComponent(
    `مرحباً، نسيت كلمة السر لحسابي في اتصل نصل.\nرقمي: ${phone.trim()}`,
  );

  return (
    <section className="auth-card">
      <h1 className="auth-title">تسجيل الدخول</h1>
      <form onSubmit={onSubmit} className="auth-form">
        <label className="auth-label">
          رقم الهاتف
          <input
            className="auth-input auth-ltr"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="0991234567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
        </label>
        <label className="auth-label">
          كلمة السر
          <input
            className="auth-input auth-ltr"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <button className="auth-btn" type="submit" disabled={busy}>
          {busy ? 'جارٍ الدخول…' : 'دخول'}
        </button>
      </form>

      {whatsapp ? (
        <a
          className="auth-link"
          href={`https://wa.me/${whatsapp}?text=${forgotText}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          نسيت كلمة السر؟ راسلنا على واتساب
        </a>
      ) : (
        <p className="auth-muted">نسيت كلمة السر؟ تواصل مع الدعم.</p>
      )}

      <p className="auth-muted">
        ما عندك حساب؟ <Link to="/register">إنشاء حساب</Link>
      </p>
    </section>
  );
}
