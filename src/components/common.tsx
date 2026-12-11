import { STATUS_LABELS, type OrderItem } from '@/lib/types';

export function Loading() {
  return <p className="auth-muted">جارٍ التحميل…</p>;
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className="auth-error" role="alert">
      {message}
    </p>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: ReadonlyArray<{ id: T; label: string }>;
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={t.id === value}
          className={t.id === value ? 'tab tab--active' : 'tab'}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const label = (STATUS_LABELS as Record<string, string>)[status] ?? status;
  return <span className={`badge badge--${status}`}>{label}</span>;
}

export function ItemsList({ items }: { items: OrderItem[] }) {
  return (
    <ul className="items">
      {items.map((i) => (
        <li key={i.id}>
          {i.qty} × {i.name}
        </li>
      ))}
    </ul>
  );
}
