import type { ReactNode } from 'react';
import styles from './Badge.module.css';

interface BadgeProps {
  variant: 'success' | 'warning' | 'danger' | 'neutral';
  children: ReactNode;
}

export function Badge({ variant, children }: BadgeProps) {
  const classes = [styles.badge, styles[variant]].join(' ');
  return <span className={classes}>{children}</span>;
}
