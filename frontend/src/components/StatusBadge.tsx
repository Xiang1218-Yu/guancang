interface Props {
  label: string;
  color?: string;
  size?: 'normal' | 'large';
}

export default function StatusBadge({ label, color = 'gray', size = 'normal' }: Props) {
  return <span className={`badge badge-${color} ${size === 'large' ? 'badge-lg' : ''}`}>{label}</span>;
}
