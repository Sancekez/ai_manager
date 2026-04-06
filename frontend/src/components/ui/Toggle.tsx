import styles from './Toggle.module.css';

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function Toggle({ checked, onChange, label, disabled = false }: ToggleProps) {
  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`${styles.track} ${checked ? styles.trackChecked : ''}`}
        onClick={() => !disabled && onChange(!checked)}
        disabled={disabled}
      >
        <span className={`${styles.thumb} ${checked ? styles.thumbChecked : ''}`} />
      </button>
      {label && <span className={styles.label}>{label}</span>}
    </div>
  );
}
