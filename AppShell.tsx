import { NavLink, Outlet } from 'react-router-dom';

function navClass({ isActive }: { isActive: boolean }): string {
  return isActive ? 'nav__item nav__item--active' : 'nav__item';
}

/** الإطار العام: ترويسة + محتوى + شريط تنقل سفلي، داخل حاوية جوال بعرض 480px. */
export function AppShell() {
  return (
    <div className="shell">
      <a className="skip" href="#main">
        تخطّي إلى المحتوى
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
      </nav>
    </div>
  );
}
