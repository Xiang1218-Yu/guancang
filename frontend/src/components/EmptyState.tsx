interface Props {
  text?: string;
}

export default function EmptyState({ text = '暂无数据' }: Props) {
  return (
    <div className="empty-state">
      <div className="empty-icon">◇</div>
      <div>{text}</div>
    </div>
  );
}
