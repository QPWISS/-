import { useState, type FormEvent } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { sb, rows } from '@/lib/api';
import { logAudit } from '@/lib/audit';
import { useAction, useLoad } from '@/lib/useLoad';
import { ErrorBox, Loading } from '@/components/common';

interface AdRow {
  id: string;
  title: string;
  subtitle: string;
  image_url: string | null;
  link_url: string | null;
  is_active: boolean;
  sort: number;
}

export function AdminAds() {
  const { account } = useAuth();
  const actorName = account?.fullName || account?.phone || 'مدير النظام';
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const act = useAction();

  const q = useLoad(
    async () =>
      rows<AdRow>(
        await sb().from('ads').select('*').order('sort').order('created_at', { ascending: false }),
      ),
    [],
  );

  async function addAd(e: FormEvent) {
    e.preventDefault();
    const ok = await act.run(async () => {
      if (!title.trim()) throw new Error('اكتب عنوان الإعلان.');
      const { error } = await sb().from('ads').insert({
        title: title.trim(),
        subtitle: subtitle.trim(),
        link_url: linkUrl.trim() || null,
        is_active: true,
      });
      if (error) throw error;
      await logAudit({
        actorName,
        action: 'create_ad',
        entityType: 'ads',
        details: { title: title.trim() },
      });
      setTitle('');
      setSubtitle('');
      setLinkUrl('');
    });
    if (ok) await q.reload();
  }

  async function toggleActive(ad: AdRow) {
    const ok = await act.run(async () => {
      const { error } = await sb()
        .from('ads')
        .update({ is_active: !ad.is_active })
        .eq('id', ad.id);
      if (error) throw error;
    });
    if (ok) await q.reload();
  }

  async function removeAd(ad: AdRow) {
    const ok = await act.run(async () => {
      const { error } = await sb().from('ads').delete().eq('id', ad.id);
      if (error) throw error;
      await logAudit({
        actorName,
        action: 'delete_ad',
        entityType: 'ads',
        details: { title: ad.title },
      });
    });
    if (ok) await q.reload();
  }

  return (
    <section className="page">
      <form className="auth-card auth-form" onSubmit={(e) => void addAd(e)}>
        <h2 className="auth-title" style={{ margin: 0 }}>إضافة إعلان / بانر</h2>
        <label className="auth-label">
          العنوان
          <input
            className="auth-input"
            placeholder="مثال: توصيل مجاني اليوم!"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="auth-label">
          الوصف (اختياري)
          <input
            className="auth-input"
            placeholder="تفاصيل العرض..."
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
          />
        </label>
        <label className="auth-label">
          رابط عند الضغط (اختياري)
          <input
            className="auth-input auth-ltr"
            placeholder="https://..."
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
          />
        </label>
        <ErrorBox message={act.error} />
        <button type="submit" className="auth-btn" disabled={act.busy}>
          نشر الإعلان
        </button>
      </form>

      {q.loading && <Loading />}
      <ErrorBox message={q.error} />
      {(q.data ?? []).map((ad) => (
        <div key={ad.id} className="auth-card">
          <div className="store-card__head">
            <strong>{ad.title}</strong>
            <span className={ad.is_active ? 'badge badge--ready' : 'badge badge--cancelled'}>
              {ad.is_active ? 'فعّال' : 'مخفي'}
            </span>
          </div>
          {ad.subtitle && <p className="auth-muted">{ad.subtitle}</p>}
          <div className="row" style={{ marginTop: 8 }}>
            <button
              type="button"
              className="auth-btn auth-btn--ghost btn-sm"
              disabled={act.busy}
              onClick={() => void toggleActive(ad)}
            >
              {ad.is_active ? 'إخفاء' : 'تفعيل'}
            </button>
            <button
              type="button"
              className="auth-btn auth-btn--ghost btn-sm"
              disabled={act.busy}
              onClick={() => void removeAd(ad)}
            >
              حذف
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
