import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import '@/styles/auth.css';

export function RegisterPage() {
  const { loading, session, signUp } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!loading && session) return <Navigate to="/account" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = await signUp(name, phone, password);
    setBusy(false);
    if (err) setError(err);
    else navigate('/account', { replace: true });
  }

  return (
    <section className="auth-card">
      <h1 className="auth-title">إنشاء حساب</h1>
      <form onSubmit={onSubmit} className="auth-form">
        <label className="auth-label">
          الاسم الكامل
          <input
            className="auth-input"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>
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
          كلمة السر (6 أحرف على الأقل)
          <input
            className="auth-input auth-ltr"
            type="password"
            autoComplete="new-password"
            minLength={6}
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
          {busy ? 'جارٍ الإنشاء…' : 'إنشاء الحساب'}
        </button>
      </form>
      <p className="auth-muted">
        عندك حساب؟ <Link to="/login">تسجيل الدخول</Link>
      </p>
    </section>
  );
}
