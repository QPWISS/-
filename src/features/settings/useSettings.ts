import { sb } from '@/lib/api';
import { useLoad } from '@/lib/useLoad';

export interface ServiceArea {
  lat: number;
  lng: number;
  radius_km: number;
  gps_adjust_m: number;
}

export interface Settings {
  serviceArea: ServiceArea;
  currency: string;
  whatsapp: string | null;
}

function num(v: unknown, d: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : d;
}

export function useSettings() {
  const state = useLoad(async (): Promise<Settings> => {
    const res = await sb().from('app_settings').select('key, value');
    if (res.error) throw res.error;
    const map = new Map<string, unknown>();
    for (const r of (res.data ?? []) as Array<{ key: string; value: unknown }>) {
      map.set(r.key, r.value);
    }
    const a = (map.get('service_area') ?? {}) as Record<string, unknown>;
    const cur = map.get('currency_label');
    const wa = map.get('contact_whatsapp');
    return {
      serviceArea: {
        lat: num(a.lat, 37.5),
        lng: num(a.lng, 35.5),
        radius_km: num(a.radius_km, 1000),
        gps_adjust_m: num(a.gps_adjust_m, 150),
      },
      currency: typeof cur === 'string' && cur ? cur : '$',
      whatsapp: typeof wa === 'string' && wa ? wa : null,
    };
  }, []);
  return { settings: state.data, loading: state.loading, reload: state.reload };
}
