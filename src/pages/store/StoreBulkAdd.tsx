import { useState, type FormEvent } from 'react';
import { sb } from '@/lib/api';
import { useAction } from '@/lib/useLoad';
import { ErrorBox } from '@/components/common';

export function StoreBulkAdd({ storeId }: { storeId: string }) {
  const [text, setText] = useState('');
  const [doneMsg, setDoneMsg] = useState('');
  const act = useAction();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setDoneMsg('');
    await act.run(async () => {
      const lines = text
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) throw new Error('اكتب منتجاً واحداً على الأقل.');

      const items = lines.map((line, idx) => {
        const parts = line.split('|').map((p) => p.trim());
        const name = parts[0] ?? '';
        const price = Number(parts[1] ?? '');
        const description = parts[2] ?? '';
        if (!name || !Number.isFinite(price) || price < 0) {
          throw new Error(`خطأ بالسطر ${idx + 1}: اكتب الصيغة (اسم المنتج | السعر | الوصف)`);
        }
        return {
          store_id: storeId,
          name,
          price,
          description: description || null,
          is_available: true,
        };
      });

      const { error } = await sb().from('products').insert(items);
      if (error) throw error;
      setText('');
      setDoneMsg(`تمت إضافة ${items.length} منتج بنجاح ✓`);
    });
  }

  return (
    <form className="auth-card auth-form" onSubmit={(e) => void submit(e)}>
      <h2 className="auth-title" style={{ margin: 0 }}>إضافة منتجات بالجملة</h2>
      <p className="auth-muted" style={{ fontSize: 13 }}>
        اكتب كل منتج بسطر منفصل بالصيغة: <strong>اسم المنتج | السعر | الوصف (اختياري)</strong>
      </p>
      <textarea
        className="auth-input"
        rows={7}
        placeholder={'شاورما عربي | 3.5 | مع بطاطا وثومية\nفروج مشوي | 8\nكولا | 1'}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <ErrorBox message={act.error} />
      {doneMsg && <p className="auth-muted">{doneMsg}</p>}
      <button type="submit" className="auth-btn" disabled={act.busy}>
        {act.busy ? 'جارٍ الإضافة…' : 'إضافة كل المنتجات'}
      </button>
    </form>
  );
}
