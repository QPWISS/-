import { useState } from 'react';
import { MapPicker } from '@/features/map/MapPicker';
import { useAuth } from '@/features/auth/AuthContext';
import { useSettings } from '@/features/settings/useSettings';
import { sb, rows } from '@/lib/api';
import { distanceM, viewLink, type LatLng } from '@/lib/geo';
import { useAction, useLoad } from '@/lib/useLoad';
import type { Address } from '@/lib/types';
import { ErrorBox, Loading } from '@/components/common';
import '@/styles/auth.css';
import '@/styles/commerce.css';

type Mode = 'gps' | 'manual';

function zoomFor(radiusKm: number): number {
  if (radiusKm > 200) return 5;
  if (radiusKm > 50) return 8;
  if (radiusKm > 10) return 11;
  return 13;
}

function AddressForm({ onSaved, onCancel }: { onSaved: () => void; onCancel: () => void }) {
  const { session } = useAuth();
  const { settings } = useSettings();
  const [pin, setPin] = useState<LatLng | null>(null);
  const [gps, setGps] = useState<LatLng | null>(null);
  const [mode, setMode] = useState<Mode>('gps');
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  const save = useAction();

  if (!settings) return <Loading />;
  const area = settings.serviceArea;
  const areaCenter: LatLng = { lat: area.lat, lng: area.lng };

  function inArea(p: LatLng): boolean {
    return distanceM(p, areaCenter) <= area.radius_km * 1000;
  }

  function onPick(p: LatLng): boolean {
    if (!inArea(p)) {
      setError('هذا الموقع خارج منطقة الخدمة.');
      return false;
    }
    if (mode === 'gps') {
      if (!gps) {
        setError('اضغط «موقعي الحالي» أولاً، أو اختر التحديد اليدوي.');
        return false;
      }
      if (distanceM(p, gps) > area.gps_adjust_m) {
        setError(`ما بتقدر تبعّد الدبّوس أكثر من ${area.gps_adjust_m} متر عن موقعك الحالي.`);
        return false;
      }
    }
    setPin(p);
    setError(null);
    return true;
  }

  function locate() {
    if (!navigator.geolocation) {
      setError('جهازك لا يدعم تحديد الموقع.');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const p: LatLng = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (!inArea(p)) {
          setError('موقعك الحالي خارج منطقة الخدمة.');
          return;
        }
        setGps(p);
        setPin(p);
        setMode('gps');
        setFocusKey((k) => k + 1);
      },
      () => {
        setLocating(false);
        setError('تعذّر تحديد موقعك. فعّل الـ GPS وأعطِ المتصفح الإذن، أو حدّد الموقع يدوياً.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  function goManual() {
    setMode('manual');
    setGps(null);
    setError(null);
  }

  async function submit() {
    if (!pin || !session) return;
    const useGps = mode === 'gps' && gps !== null;
    const ok = await save.run(async () => {
      const { error: e } = await sb()
        .from('customer_addresses')
        .insert({
          customer_id: session.user.id,
          lat: pin.lat,
          lng: pin.lng,
          details: details.trim() || null,
          source: useGps ? 'gps' : 'manual',
          gps_lat: useGps && gps ? gps.lat : null,
          gps_lng: useGps && gps ? gps.lng : null,
        });
      if (e) throw e;
    });
    if (ok) onSaved();
  }

  return (
    <section className="auth-card">
      <h2 className="auth-title">عنوان جديد</h2>
      <div className="row">
        <button type="button" className="auth-btn" onClick={locate} disabled={locating}>
          {locating ? 'جارٍ التحديد…' : '📍 موقعي الحالي'}
        </button>
        {mode === 'gps' ? (
          <button type="button" className="auth-btn auth-btn--ghost" onClick={goManual}>
            ما اشتغل الـ GPS؟ حدّد يدوياً
          </button>
        ) : (
          <span className="badge badge--pending">تحديد يدوي</span>
        )}
      </div>
      <p className="auth-muted">
        {mode === 'gps'
          ? `بعد تحديد موقعك تقدر تحرّك الدبّوس حتى ${area.gps_adjust_m} متر.`
          : 'اضغط على الخريطة لتحديد الموقع. الطلبات اليدوية بتظهر للمدير والسائق بعلامة «يدوي».'}
      </p>
      <MapPicker
        center={areaCenter}
        zoom={zoomFor(area.radius_km)}
        circle={{ center: areaCenter, radiusKm: area.radius_km }}
        pin={pin}
        onPick={onPick}
        focusKey={focusKey}
      />
      <label className="auth-label">
        تفاصيل العنوان (اختياري)
        <input
          className="auth-input"
          type="text"
          placeholder="رقم البناء، الطابق، علامة مميزة"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
        />
      </label>
      <ErrorBox message={error ?? save.error} />
      <button
        type="button"
        className="auth-btn"
        disabled={!pin || save.busy}
        onClick={() => void submit()}
      >
        {save.busy ? 'جارٍ الحفظ…' : 'حفظ العنوان'}
      </button>
      <button type="button" className="auth-btn auth-btn--ghost" onClick={onCancel}>
        إلغاء
      </button>
    </section>
  );
}

export function AddressesPage() {
  const { session } = useAuth();
  const uid = session?.user.id ?? '';
  const [adding, setAdding] = useState(false);
  const del = useAction();
  const list = useLoad(
    async () =>
      rows<Address>(
        await sb()
          .from('customer_addresses')
          .select('*')
          .eq('customer_id', uid)
          .order('created_at', { ascending: false }),
      ),
    [uid],
  );

  async function remove(id: string) {
    if (!window.confirm('حذف هذا العنوان؟')) return;
    const ok = await del.run(async () => {
      const { error } = await sb().from('customer_addresses').delete().eq('id', id);
      if (error) throw error;
    });
    if (ok) await list.reload();
  }

  if (adding) {
    return (
      <AddressForm
        onSaved={() => {
          setAdding(false);
          void list.reload();
        }}
        onCancel={() => setAdding(false)}
      />
    );
  }

  return (
    <section className="auth-card">
      <h1 className="auth-title">عناوين التوصيل</h1>
      {list.loading && <Loading />}
      <ErrorBox message={list.error ?? del.error} />
      {(list.data ?? []).map((a) => (
        <div key={a.id} className="addr">
          <div>
            <strong>{a.details || 'بدون تفاصيل'}</strong>{' '}
            <span className={a.source === 'gps' ? 'badge badge--ready' : 'badge badge--pending'}>
              {a.source === 'gps' ? 'GPS' : 'يدوي'}
            </span>
            <div>
              <a className="auth-link" href={viewLink(a)} target="_blank" rel="noopener noreferrer">
                عرض على الخريطة
              </a>
            </div>
          </div>
          <button
            type="button"
            className="auth-btn auth-btn--ghost btn-sm"
            onClick={() => void remove(a.id)}
          >
            حذف
          </button>
        </div>
      ))}
      {!list.loading && (list.data ?? []).length === 0 && (
        <p className="auth-muted">ما عندك عناوين محفوظة.</p>
      )}
      <button type="button" className="auth-btn" onClick={() => setAdding(true)}>
        + إضافة عنوان
      </button>
    </section>
  );
}

