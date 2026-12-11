import { useState, type FormEvent } from 'react';
import { sb, rows } from '@/lib/api';
import { useAction, useLoad } from '@/lib/useLoad';
import type { Category } from '@/lib/types';
import { ErrorBox, Loading } from '@/components/common';

export function AdminCategories() {
  const [name, setName] = useState('');
  const act = useAction();
  const q = useLoad(
    async () => rows<Category>(await sb().from('categories').select('*').order('sort').order('name')),
    [],
  );

  async function add(e: FormEvent) {
    e.preventDefault();
    const ok = await act.run(async () => {
      if (!name.trim()) throw new Error('اكتب اسم القسم.');
      const { error } = await sb().from('categories').insert({ name: name.trim() });
      if (error) throw error;
    });
    if (ok) {
      setName('');
      await q.reload();
    }
  }

  async function toggle(c: Category) {
    const ok = await act.run(async () => {
      const { error } = await sb()
        .from('categories')
        .update({ is_active: !c.is_active })
        .eq('id', c.id);
      if (error) throw error;
    });
    if (ok) await q.reload();
  }

  return (
    <div className="page">
      <form className="auth-card auth-form" onSubmit={(e) => void add(e)}>
        <input
          className="auth-input"
          placeholder="اسم القسم الجديد"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="auth-btn" disabled={act.busy}>
          إضافة قسم
        </button>
      </form>
      <ErrorBox message={q.error ?? act.error} />
      {q.loading && <Loading />}
      {(q.data ?? []).map((c) => (
        <div key={c.id} className="product">
          <strong>{c.name}</strong>
          <button
            type="button"
            className="auth-btn auth-btn--ghost btn-sm"
            disabled={act.busy}
            onClick={() => void toggle(c)}
          >
            {c.is_active ? 'إيقاف' : 'تفعيل'}
          </button>
        </div>
      ))}
    </div>
  );
}
