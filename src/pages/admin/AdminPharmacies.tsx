import { useState, type FormEvent } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { sb, rows } from '@/lib/api';
import { logAudit } from '@/lib/audit';
import { useAction, useLoad } from '@/lib/useLoad';
import { ErrorBox, Loading } from '@/components/common';

interface PharmacyRow {
  id: string;
  name: string;
  phone: string;
  address: string;
  is_on_duty: boolean;
  is_active: boolean;
}

export function AdminPharmacies() {
  const { account } = useAuth();
  const actorName = account?.fullName || account?.phone || 'مدير النظام';
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const act = useAction();

  const q = useLoad(
    async () =>
      rows<PharmacyRow>(
        await sb()
          .from('pharmacies')
          .select('*')
          .order('is_on_duty', { ascending: false })
          .order('name'),
      ),
    [],
  );

  async function addPharmacy(e: FormEvent) {
    e.preventDefault();
    const ok = await act.run(async () => {
      if (!name.trim()) throw new Error('اكتب اسم الصيدلية.');
      const { error } = await sb().from('pharmacies').insert({
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        is_on_duty: false,
        is_active: true,
      });
      if (error) throw error;
      await logAudit({
        actorName,
        action: 'create_pharmacy',
        entityType: 'pharmacies',
        details: { name: name.trim() },
      });
      setName('');
      setPhone('');
      setAddress('');
    });
    if (ok) await q.reload();
  }

  async function toggleDuty(p: PharmacyRow) {
    const ok = await act.run(async () => {
      const { error } = await sb()
        .from('pharmacies')
        .update({ is_on_duty: !p.is_on_duty })
        .eq('id', p.id);
      if (error) throw error;
      await logAudit({
        actorName,
        action: 'toggle_pharmacy_duty',
        entityType: 'pharmacies',
        details: { name: p.name, is_on_duty: !p.is_on_duty },
      });
    });
    if (ok) await q.reload();
  }

  async function removePharmacy(p: PharmacyRow) {
    const ok = await act.run(async () => {
      const { error } = await sb().from('pharmacies').delete().eq('id', p.id);
      if (error) throw error;
    });
    if (ok) await q.reload();
  }

  return (
    <section className="page">
      <form className="auth-card auth-form" onSubmit={(e) => void addPharmacy(e)}>
        <h2 className="auth-title" style={{ margin: 0 }}>إضافة صيدلية</h2>
        <label className="auth-label">
          اسم الصيدلية
          <input
            className="auth-input"
            placeholder="مثال: صيدلية الشفاء"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="auth-label">
          رقم الهاتف
          <input
            className="auth-input auth-ltr"
            type="tel"
            placeholder="0991234567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <label className="auth-label">
          العنوان
          <input
            className="auth-input"
            placeholder="الشارع الرئيسي..."
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </label>
        <ErrorBox message={act.error} />
        <button type="submit" className="auth-btn" disabled={act.busy}>
          إضافة صيدلية
        </button>
      </form>

      {q.loading && <Loading />}
      <ErrorBox message={q.error} />
      {(q.data ?? []).map((p) => (
        <div key={p.id} className="auth-card">
          <div className="store-card__head">
            <strong>💊 {p.name}</strong>
            <span className={p.is_on_duty ? 'badge badge--ready' : 'badge badge--pending'}>
              {p.is_on_duty ? 'مناوبة الآن' : 'غير مناوبة'}
            </span>
          </div>
          {p.address && <p className="auth-muted">{p.address}</p>}
          {p.phone && <small className="auth-ltr">{p.phone}</small>}
          <div className="row" style={{ marginTop: 8 }}>
            <button
              type="button"
              className={p.is_on_duty ? 'auth-btn auth-btn--ghost btn-sm' : 'auth-btn btn-sm'}
              disabled={act.busy}
              onClick={() => void toggleDuty(p)}
            >
              {p.is_on_duty ? 'إنهاء المناوبة' : 'تعيين كمناوبة اليوم'}
            </button>
            <button
              type="button"
              className="auth-btn auth-btn--ghost btn-sm"
              disabled={act.busy}
              onClick={() => void removePharmacy(p)}
            >
              حذف
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
