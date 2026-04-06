import styles from './StatsCard.module.css';

interface StatsCardProps {
  value: string | number;
  label: string;
  extra?: string;
}

export function StatsCard({ value, label, extra }: StatsCardProps) {
  return (
    <div className={styles.card}>
      <div className={styles.value}>{value}</div>
      <div className={styles.label}>{label}</div>
      {extra && <div className={styles.extra}>{extra}</div>}
    </div>
  );
}
