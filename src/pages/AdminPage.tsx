import { useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { useSettings } from '@/features/settings/useSettings';
import { isSuperAdmin } from '@/lib/roles';
import { Tabs } from '@/components/common';
import { AdminAds } from '@/pages/admin/AdminAds';
import { AdminAuditLog } from '@/pages/admin/AdminAuditLog';
import { AdminCategories } from '@/pages/admin/AdminCategories';
import { AdminDrivers } from '@/pages/admin/AdminDrivers';
import { AdminOrders } from '@/pages/admin/AdminOrders';
import { AdminPharmacies } from '@/pages/admin/AdminPharmacies';
import { AdminSettings } from '@/pages/admin/AdminSettings';
import { AdminStores } from '@/pages/admin/AdminStores';
import { AdminTickets } from '@/pages/admin/AdminTickets';
import { AdminUsers } from '@/pages/admin/AdminUsers';
import '@/styles/auth.css';
import '@/styles/commerce.css';

type Tab =
  | 'orders'
  | 'drivers'
  | 'stores'
  | 'categories'
  | 'ads'
  | 'pharmacies'
  | 'tickets'
  | 'users'
  | 'settings'
  | 'audit';

export function AdminPage() {
  const { account } = useAuth();
  const { settings } = useSettings();
  const cur = settings?.currency ?? '$';
  const superAdmin = account ? isSuperAdmin(account.roles) : false;
  const [tab, setTab] = useState<Tab>('orders');

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'orders', label: 'الطلبات' },
    { id: 'drivers', label: 'السائقون' },
    { id: 'stores', label: 'المتاجر' },
    { id: 'categories', label: 'الأقسام' },
    { id: 'ads', label: 'الإعلانات' },
    { id: 'pharmacies', label: 'الصيدليات' },
    { id: 'tickets', label: 'الشكاوى' },
    { id: 'users', label: 'المستخدمون' },
  ];
  if (superAdmin) {
    tabs.push({ id: 'settings', label: 'الإعدادات' });
    tabs.push({ id: 'audit', label: 'سجل التدقيق' });
  }

  return (
    <div className="page">
      <h1 className="auth-title">لوحة الإدارة</h1>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'orders' && <AdminOrders cur={cur} />}
      {tab === 'drivers' && <AdminDrivers cur={cur} />}
      {tab === 'stores' && <AdminStores />}
      {tab === 'categories' && <AdminCategories />}
      {tab === 'ads' && <AdminAds />}
      {tab === 'pharmacies' && <AdminPharmacies />}
      {tab === 'tickets' && <AdminTickets />}
      {tab === 'users' && <AdminUsers />}
      {tab === 'settings' && superAdmin && <AdminSettings />}
      {tab === 'audit' && superAdmin && <AdminAuditLog />}
    </div>
  );
}
