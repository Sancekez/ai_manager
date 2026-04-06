import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuthStore } from '../store/authStore';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { useToast } from '../hooks/useToast';
import apiClient from '../api/client';
import styles from './Settings.module.css';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Обязательное поле'),
    newPassword: z.string().min(6, 'Минимум 6 символов'),
    confirmPassword: z.string().min(1, 'Обязательное поле'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Пароли не совпадают',
    path: ['confirmPassword'],
  });

type PasswordForm = z.infer<typeof passwordSchema>;

export function Settings() {
  const user = useAuthStore((s) => s.user);
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
  });

  async function onSubmit(data: PasswordForm) {
    try {
      setLoading(true);
      await apiClient.patch('/api/auth/password', {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      reset();
      addToast('Пароль изменён', 'success');
    } catch {
      addToast('Ошибка смены пароля', 'danger');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <h1>Настройки</h1>

      <Card title="Профиль">
        <div className={styles.form}>
          <div>
            <div className={styles.fieldLabel}>Имя</div>
            <div className={styles.readOnly}>{user?.name ?? '---'}</div>
          </div>
          <div>
            <div className={styles.fieldLabel}>Email</div>
            <div className={styles.readOnly}>{user?.email ?? '---'}</div>
          </div>
          <div>
            <div className={styles.fieldLabel}>Роль</div>
            <div className={styles.readOnly}>{user?.role ?? '---'}</div>
          </div>
        </div>
      </Card>

      <Card title="Смена пароля">
        <form className={styles.form} onSubmit={handleSubmit(onSubmit)}>
          <Input
            label="Текущий пароль"
            type="password"
            error={errors.currentPassword?.message}
            {...register('currentPassword')}
          />
          <Input
            label="Новый пароль"
            type="password"
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <Input
            label="Подтверждение пароля"
            type="password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
          <Button type="submit" loading={loading}>
            Сменить пароль
          </Button>
        </form>
      </Card>
    </div>
  );
}
