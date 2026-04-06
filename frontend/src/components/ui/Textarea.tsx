import { forwardRef, type TextareaHTMLAttributes } from 'react';
import styles from './Textarea.module.css';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, helperText, className, ...rest }, ref) => {
    const textareaClasses = [
      styles.textarea,
      error ? styles.textareaError : '',
      className,
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div className={styles.wrapper}>
        {label && <label className={styles.label}>{label}</label>}
        <textarea ref={ref} className={textareaClasses} {...rest} />
        {error && <span className={styles.error}>{error}</span>}
        {helperText && !error && (
          <span className={styles.helper}>{helperText}</span>
        )}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
