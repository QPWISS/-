import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { MapPicker } from '@/features/map/MapPicker';
import { useSettings } from '@/features/settings/useSettings';
import { sb } from '@/lib/api';
import { logAudit } from '@/lib/audit';
import type { LatLng } from '@/lib/geo';
import { useAction } from '@/lib/useLoad';
import { ErrorBox, Loading } from '@/components/common';

const CURRENCY_PRESETS = [
  { label: 'دولار ($)', value: '$' },
  { label: 'ليرة تركية (ل.ت)', value: 'ل.ت' },
  { label: 'ليرة سورية (ل.س)', value: 'ل.س' },
];

export function AdminSettings() {
  const { account } = useAuth();
  const { settings, reload } = useSettings();
  const [center, setCenter] = useState<LatLng | null>(null);
  const [radius, setRadius] = useState('');
  const [adjust, setAdjust] = useState('');
  const [currency, setCurrency] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [saved, setSaved] = useState(false);
  const act = useAction();

  useEffect(() => {
    if (!settings) return;
    setCenter({ lat: settings.serviceArea.lat, lng: settings.serviceArea.lng });
    setRadius(String(settings.serviceArea.radius_km));
    setAdjust(String(settings.serviceArea.gps_adjust_m));
    setCurrency(settings.currency);
    setWhatsapp(settings.whatsapp ?? '');
  }, [settings]);

  if (!settings || !center) return <Loading />;

  const r = Number(radius);
  const prevCurrency = settings.currency;

  async function save() {
    setSaved(false);
    const ok = await act.run(async () => {
      const a = Number(adjust);
      const wa = whatsapp.replace(/\D/g, '');
      const nextCur = currency.trim();
      if (!center) throw new Error('حدّد المركز على الخريطة.');
      if (!(r > 0 && r <= 3000)) throw new Error('نصف القطر لازم يكون بين 0.1 و 3000 كم.');
      if (!(a >= 20 && a <= 2000)) throw new Error('حد تعديل الدبّوس لازم يكون بين 20 و 2000 متر.');
      if (!nextCur) throw new Error('اكتب رمز العملة.');
      const { error } = await sb()
        .from('app_settings')
        .upsert(
          [
            {
              key: 'service_area',
              value: { lat: center.lat, lng: center.lng, radius_km: r, gps_adjust_m: a },
              audience: 'public',
            },
            { key: 'currency_label', value: nextCur, audience: 'public' },
            { key: 'contact_whatsapp', value: wa, audience: 'public' },
          ],
          { onConflict: 'key' },
        );
      if (error) throw error;

      const actorName = account?.fullName || account?.phone || 'مدير النظام';
      if (nextCur !== prevCurrency) {
        await logAudit({
          actorName,
          action: 'change_currency',
          entityType: 'app_settings',
          entityId: 'currency_label',
          details: { from: prevCurrency, to: nextCur },
        });
      } else {
        await logAudit({
          actorName,
          action: 'update_settings',
          entityType: 'app_settings',
          details: { currency: nextCur, radius_km: r, whatsapp: wa },
        });
      }
    });
    if (ok) {
      setSaved(true);
      await reload();
    }
  }

  return (
    <section className="auth-card">
      <h2 className="auth-title">منطقة الخدمة والإعدادات</h2>
      <p className="auth-muted">اضغط على الخريطة لتحديد مركز المنطقة. الدائرة الحمرا هي النطاق.</p>
      <MapPicker
        center={center}
        zoom={r > 200 ? 5 : r > 50 ? 8 : r > 10 ? 11 : 13}
        circle={{ center, radiusKm: r > 0 ? r : 0.1 }}
        pin={center}
        onPick={(p) => {
          setCenter(p);
          return true;
        }}
      />
      <label className="auth-label">
        نصف القطر (كم)
        <input
          className="auth-input auth-ltr"
          type="number"
          min="0.1"
          step="0.1"
          value={radius}
          onChange={(e) => setRadius(e.target.value)}
        />
      </label>
      <label className="auth-label">
        أقصى تعديل للدبّوس عن الـ GPS (متر)
        <input
          className="auth-input auth-ltr"
          type="number"
          min="20"
          value={adjust}
          onChange={(e) => setAdjust(e.target.value)}
        />
      </label>

      <div className="auth-label">
        <span>العملة المعتمدة</span>
        <div className="row" style={{ marginTop: 6, marginBottom: 6, flexWrap: 'wrap' }}>
          {CURRENCY_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              className={
                currency.trim() === preset.value
                  ? 'auth-btn btn-sm'
                  : 'auth-btn auth-btn--ghost btn-sm'
              }
              onClick={() => setCurrency(preset.value)}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <input
          className="auth-input"
          placeholder="أو اكتب رمز عملة مخصص..."
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
        />
      </div>

      <label className="auth-label">
        واتساب الدعم (بصيغة دولية، أرقام فقط)
        <input
          className="auth-input auth-ltr"
          type="tel"
          placeholder="963991234567"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
        />
      </label>
      <ErrorBox message={act.error} />
      {saved && <p className="auth-muted">تم الحفظ ✓</p>}
      <button type="button" className="auth-btn" disabled={act.busy} onClick={() => void save()}>
        حفظ الإعدادات
      </button>
    </section>
  );
}
