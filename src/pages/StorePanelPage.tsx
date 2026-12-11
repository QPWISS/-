import { useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { useSettings } from '@/features/settings/useSettings';
import { sb, rows } from '@/lib/api';
import { useAction, useLoad } from '@/lib/useLoad';
import { isAdmin } from '@/lib/roles';
import type { Store } from '@/lib/types';
import { ErrorBox, Loading, Tabs } from '@/components/common';
import { StoreOrders } from '@/pages/store/StoreOrders';
import { StoreProducts } from '@/pages/store/StoreProducts';
import '@/styles/auth.css';
import '@/styles/commerce.css';

type Tab = 'orders' | 'products';

export function StorePanelPage() {
  const { session, account } = useAuth();
  const uid = session?.user.id ?? '';
  const admin = account ? isAdmin(account.roles) : false;
  const { settings } = useSettings();
  const cur = settings?.currency ?? '$';
  const [tab, setTab] = useState<Tab>('orders');
  const [pick, setPick] = useState('');
  const toggle = useAction();

  const stores = useLoad(
    async () => {
      if (admin) {
        return rows<Store>(await sb().from('stores').select('*').order('name'));
      }
      const staff = rows<{ store_id: string }>(
        await sb().from('store_staff').select('store_id').eq('user_id', uid),
      );
      if (staff.length === 0) return [];
      return rows<Store>(
        await sb()
          .from('stores')
          .select('*')
          .in(
            'id',
            staff.map((s) => s.store_id),
          ),
      );
    },
    [uid, admin],
  );

  const list = stores.data ?? [];
  const current = list.find((s) => s.id === pick) ?? list[0] ?? null;

  async function setOpen(open: boolean) {
    if (!current) return;
    const ok = await toggle.run(async () => {
      const { error } = await sb().rpc('set_store_open', { p_store: current.id, p_open: open });
      if (error) throw error;
    });
    if (ok) await stores.reload();
  }

  if (stores.loading) return <Loading />;

  return (
    <div className="page">
      <h1 className="auth-title">لوحة المتجر</h1>
      <ErrorBox message={stores.error ?? toggle.error} />
      {!current ? (
        <p className="auth-muted">ما في متجر مربوط بحسابك. اطلب من الإدارة تربطك بمتجر.</p>
      ) : (
        <>
          {list.length > 1 && (
            <select
              className="auth-input"
              value={current.id}
              onChange={(e) => setPick(e.target.value)}
            >
              {list.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          <div className="row">
            <span className={current.is_open ? 'badge badge--ready' : 'badge badge--cancelled'}>
              {current.is_open ? 'المتجر مفتوح' : 'المتجر مغلق'}
            </span>
            <button
              type="button"
              className="auth-btn auth-btn--ghost btn-sm"
              disabled={toggle.busy}
              onClick={() => void setOpen(!current.is_open)}
            >
              {current.is_open ? 'إغلاق المتجر' : 'فتح المتجر'}
            </button>
          </div>
          <Tabs
            tabs={[
              { id: 'orders' as Tab, label: 'الطلبات' },
              { id: 'products' as Tab, label: 'المنتجات' },
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === 'orders' ? (
            <StoreOrders storeId={current.id} cur={cur} />
          ) : (
            <StoreProducts storeId={current.id} cur={cur} />
          )}
        </>
      )}
    </div>
  );
}
