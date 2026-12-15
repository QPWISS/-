import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from './AppShell';
import { RouteError } from './RouteError';
import { HomePage } from '@/pages/HomePage';
import { StatusPage } from '@/pages/StatusPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ChangePasswordPage } from '@/pages/ChangePasswordPage';
import { AccountPage } from '@/pages/AccountPage';
import { ShopPage } from '@/pages/ShopPage';
import { CartPage } from '@/pages/CartPage';
import { OrdersPage } from '@/pages/OrdersPage';
import { OrderPage } from '@/pages/OrderPage';
import { AddressesPage } from '@/pages/AddressesPage';
import { StorePanelPage } from '@/pages/StorePanelPage';
import { DriverPage } from '@/pages/DriverPage';
import { AdminPage } from '@/pages/AdminPage';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { RequireRole } from '@/features/auth/RequireRole';
import { useAuth } from '@/features/auth/AuthContext';
import { hasRole, isAdmin } from '@/lib/roles';

function HomeRoute() {
  const { account } = useAuth();
  const roles = account?.roles ?? [];

  if (!isAdmin(roles) && hasRole(roles, 'driver')) {
    return <Navigate to="/driver" replace />;
  }
  return <HomePage />;
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomeRoute /> },
      { path: 'status', element: <StatusPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'shop/:storeId', element: <ShopPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'account', element: (<RequireAuth><AccountPage /></RequireAuth>) },
      { path: 'change-password', element: (<RequireAuth><ChangePasswordPage /></RequireAuth>) },
      { path: 'orders', element: (<RequireAuth><OrdersPage /></RequireAuth>) },
      { path: 'orders/:orderId', element: (<RequireAuth><OrderPage /></RequireAuth>) },
      { path: 'addresses', element: (<RequireAuth><AddressesPage /></RequireAuth>) },
      { path: 'store', element: (<RequireRole roles={['store_manager']}><StorePanelPage /></RequireRole>) },
      { path: 'driver', element: (<RequireRole roles={['driver']}><DriverPage /></RequireRole>) },
      { path: 'admin', element: (<RequireRole roles={['admin', 'super_admin']}><AdminPage /></RequireRole>) },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
