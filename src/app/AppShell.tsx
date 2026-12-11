import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';

function navClass({ isActive }: { isActive: boolean }): string {
  return isActive ? 'nav__item nav__item--active' : 'nav__item';
}

/** هيكل التطبيق: ترويسة + محتوى + تبويب سفلي (الرئيسية، الحالة، الحساب). */
export function AppShell() {
  const { session } = useAuth();

  return (
    <div className="shell">
      <a className="skip" href="#main">
        تخطي إلى المحتوى
      </a>
      <header className="shell__header">
        <img src="/icon-192.png" alt="" width={44} height={44} className="shell__logo" />
        <div>
          <h1 className="shell__title">اتصل نصل</h1>
          <div className="shell__sub">التوصيل ضمن مارع</div>
        </div>
      </header>
      <main className="shell__main" id="main">
        <Outlet />
      </main>
      <nav className="shell__nav" aria-label="التنقل الرئيسي">
        <NavLink to="/" end className={navClass}>
          <span aria-hidden="true">🏠</span>
          <small>الرئيسية</small>
        </NavLink>
        <NavLink to="/status" className={navClass}>
          <span aria-hidden="true">🩺</span>
          <small>الحالة</small>
        </NavLink>
        <NavLink to={session ? '/account' : '/login'} className={navClass}>
          <span aria-hidden="true">👤</span>
          <small>{session ? 'حسابي' : 'دخول'}</small>
        </NavLink>
      </nav>
    </div>
  );
}
