import { createPortal } from 'react-dom';
import { useToast } from '../../hooks/useToast';
import styles from './Toast.module.css';

export function ToastContainer() {
  const { toasts } = useToast();

  if (toasts.length === 0) return null;

  return createPortal(
    <div className={styles.container}>
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`${styles.toast} ${styles[toast.variant]}`}
        >
          {toast.message}
        </div>
      ))}
    </div>,
    document.body
  );
}
