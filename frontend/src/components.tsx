import { ReactNode } from 'react';
import { LABELS } from './api';

export function Badge({ kind, value }: { kind: keyof typeof LABELS; value?: string }) {
  const color = pickColor(kind, value);
  const text = value ? (LABELS[kind] as Record<string, string>)[value] || value : '-';
  return <span className={`badge ${color}`}>{text}</span>;
}

function pickColor(kind: string, value?: string): string {
  if (!value) return 'gray';
  const map: Record<string, string> = {
    // collection status
    archived: 'gray', assessing: 'blue', planning: 'amber',
    under_review: 'brand', restoring: 'blue', completed: 'green',
    // plan status
    draft: 'gray', submitted: 'brand', returned: 'amber',
    approved: 'green', rejected: 'red', executing: 'blue', done: 'green',
    // approval / decision
    pending: 'amber', approve: 'green', reject: 'red', return: 'amber',
    // risk / severity
    low: 'green', medium: 'amber', high: 'red',
    // image kind
    before: 'gray', during: 'blue', after: 'green', detail: 'brand', damage: 'red',
    // role
    restorer: 'blue', manager: 'brand', committee: 'green', admin: 'gray',
    // phase
    in_progress: 'blue',
  };
  return map[value] || 'gray';
}

export function Stat({
  num, label, warn,
}: { num: ReactNode; label: string; warn?: boolean }) {
  return (
    <div className={`stat ${warn ? 'warn' : ''}`}>
      <div className="num">{num}</div>
      <div className="lbl">{label}</div>
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="empty">{text}</div>;
}

export function fmtDate(d?: string): string {
  if (!d) return '-';
  const date = new Date(d);
  return date.toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
}

export function fmtDay(d?: string): string {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('zh-CN');
}

export function Modal({
  title, children, onClose, wide,
}: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(30,22,15,0.45)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100,
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{ width: wide ? 720 : 520, maxHeight: '86vh', overflowY: 'auto', margin: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="spread mb">
          <h3 style={{ margin: 0 }}>{title}</h3>
          <button className="btn ghost sm" onClick={onClose}>关闭</button>
        </div>
        {children}
      </div>
    </div>
  );
}
