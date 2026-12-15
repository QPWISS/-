import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useCart } from '@/features/cart/CartContext';
import { hasRole, isAdmin } from '@/lib/roles';

function navClass({ isActive }: { isActive: boolean }): string {
  return isActive ? 'nav__item nav__item--active' : 'nav__item';
}

export function AppShell() {
  const { session, account } = useAuth();
  const { count } = useCart();
  const roles = account?.roles ?? [];
  const driverOnly = !isAdmin(roles) && hasRole(roles, 'driver');

  return (
    <div className="shell">
      <a className="skip" href="#main">
        تخطي إلى المحتوى
      </a>
      <header className="shell__header">
        <img src="/icon-192.png" alt="" width={44} height={44} className="shell__logo" />
        <div>
          <h1 className="shell__title">اتصل نصل</h1>
          <div className="shell__sub">{driverOnly ? 'واجهة السائق' : 'التوصيل ضمن مارع'}</div>
        </div>
      </header>
      <main className="shell__main" id="main">
        <Outlet />
      </main>
      <nav className="shell__nav" aria-label="التنقل الرئيسي">
        {driverOnly ? (
          <>
            <NavLink to="/driver" className={navClass}>
              <span aria-hidden="true">🛵</span>
              <small>الطلبات</small>
            </NavLink>
            <NavLink to="/account" className={navClass}>
              <span aria-hidden="true">👤</span>
              <small>حسابي</small>
            </NavLink>
          </>
        ) : (
          <>
            <NavLink to="/" end className={navClass}>
              <span aria-hidden="true">🏠</span>
              <small>الرئيسية</small>
            </NavLink>
            <NavLink to="/cart" className={navClass}>
              <span aria-hidden="true">🛒</span>
              <small>{count > 0 ? `السلة (${count})` : 'السلة'}</small>
            </NavLink>
            <NavLink to="/orders" className={navClass}>
              <span aria-hidden="true">📦</span>
              <small>طلباتي</small>
            </NavLink>
            <NavLink to={session ? '/account' : '/login'} className={navClass}>
              <span aria-hidden="true">👤</span>
              <small>{session ? 'حسابي' : 'دخول'}</small>
            </NavLink>
          </>
        )}
      </nav>
    </div>
  );
}
