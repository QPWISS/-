import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { RequireAuth } from './RequireAuth';
import { isAdmin, type AppRole } from '@/lib/roles';

export function RequireRole({
  roles,
  children,
}: {
  roles: readonly AppRole[];
  children: ReactNode;
}) {
  const { account } = useAuth();
  let body: ReactNode;
  if (!account) body = <p className="auth-muted">جارٍ تحميل الصلاحيات…</p>;
  else if (isAdmin(account.roles) || roles.some((r) => account.roles.includes(r))) body = children;
  else body = <p className="auth-error">ما عندك صلاحية لهذه الصفحة.</p>;
  return <RequireAuth>{body}</RequireAuth>;
}
