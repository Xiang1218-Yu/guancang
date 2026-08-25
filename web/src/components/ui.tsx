import { ReactNode, useEffect } from 'react';

export function Card({ title, extra, children, className = '' }: { title?: ReactNode; extra?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`card ${className}`}>
      {(title || extra) && (
        <div className="card-title-row">
          {title && <h3>{title}</h3>}
          <div style={{ marginLeft: 'auto' }}>{extra}</div>
        </div>
      )}
      {children}
    </div>
  );
}

export function Btn({
  children,
  variant,
  size,
  ...rest
}: {
  children: ReactNode;
  variant?: 'primary' | 'danger' | 'ghost';
  size?: 'sm';
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = ['btn', variant === 'primary' ? 'btn-primary' : '', variant === 'danger' ? 'btn-danger' : '', variant === 'ghost' ? 'btn-ghost' : '', size === 'sm' ? 'btn-sm' : '']
    .filter(Boolean)
    .join(' ');
  return (
    <button className={cls} {...rest}>
      {children}
    </button>
  );
}

export function StatusBadge({ status, map }: { status: string; map?: Record<string, string> }) {
  const label = map?.[status] || status;
  return <span className={`badge badge-${status}`}>{label}</span>;
}

export function Modal({ title, onClose, children, width }: { title: string; onClose: () => void; children: ReactNode; width?: number }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="modal-mask" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={width ? { maxWidth: width } : {}}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

export function Empty({ text = '暂无数据' }: { text?: string }) {
  return <div className="empty">— {text} —</div>;
}

export function ErrorNote({ message }: { message?: string | null }) {
  if (!message) return null;
  return <div className="toast-err">{message}</div>;
}

export function OkNote({ message }: { message?: string | null }) {
  if (!message) return null;
  return <div className="toast-ok">{message}</div>;
}

export function Tabs({ tabs, active, onChange }: { tabs: { key: string; label: string }[]; active: string; onChange: (k: string) => void }) {
  return (
    <div className="tabs">
      {tabs.map((t) => (
        <div key={t.key} className={`tab ${active === t.key ? 'active' : ''}`} onClick={() => onChange(t.key)}>
          {t.label}
        </div>
      ))}
    </div>
  );
}

export function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}
