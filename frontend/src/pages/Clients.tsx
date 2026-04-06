import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { getClients, createClient, deleteClient, toggleBot } from '../api/clients.api';
import { Card } from '../components/ui/Card';
import { Table } from '../components/ui/Table';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { Textarea } from '../components/ui/Textarea';
import { Toggle } from '../components/ui/Toggle';
import { Badge } from '../components/ui/Badge';
import { useToast } from '../hooks/useToast';
import type { Client } from '../types';
import styles from './Clients.module.css';

const createClientSchema = z.object({
  igAccountId: z.string().min(1, 'Обязательное поле'),
  igUsername: z.string().min(1, 'Обязательное поле'),
  igAccessToken: z.string().min(1, 'Обязательное поле'),
  shopName: z.string().min(1, 'Обязательное поле'),
  shopDescription: z.string().optional(),
  shopContacts: z.string().optional(),
});

type CreateClientForm = z.infer<typeof createClientSchema>;

export function Clients() {
  const [modalOpen, setModalOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ['clients'],
    queryFn: getClients,
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateClientForm) => createClient(data),
    onSuccess: (newClient) => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      setModalOpen(false);
      addToast('Клиент создан', 'success');
      navigate(`/clients/${newClient.id}`);
    },
    onError: () => {
      addToast('Ошибка создания клиента', 'danger');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteClient(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      addToast('Клиент удалён', 'success');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => toggleBot(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateClientForm>({
    resolver: zodResolver(createClientSchema),
  });

  function onOpenModal() {
    reset();
    setModalOpen(true);
  }

  const planBadge = (plan: string) => {
    const variant = plan === 'PRO' ? 'success' : plan === 'STARTER' ? 'warning' : 'neutral';
    return <Badge variant={variant}>{plan}</Badge>;
  };

  const columns = [
    {
      key: 'igUsername',
      header: '@Username',
      render: (c: Client) => `@${c.igUsername}`,
    },
    { key: 'shopName', header: 'Магазин' },
    {
      key: 'plan',
      header: 'Тариф',
      render: (c: Client) => planBadge(c.plan),
    },
    {
      key: 'botEnabled',
      header: 'Бот',
      render: (c: Client) => (
        <Toggle
          checked={c.botEnabled}
          onChange={() => toggleMutation.mutate(c.id)}
        />
      ),
    },
    {
      key: 'todayMessages',
      header: 'Сегодня',
      render: (c: Client) => c.todayMessages ?? 0,
    },
    {
      key: 'actions',
      header: 'Действия',
      render: (c: Client) => (
        <div className={styles.actions}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/clients/${c.id}`)}
          >
            Открыть
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              if (window.confirm('Удалить клиента?')) {
                deleteMutation.mutate(c.id);
              }
            }}
          >
            Удалить
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <h1>Клиенты</h1>
        <Button onClick={onOpenModal}>Добавить клиента</Button>
      </div>

      <Card>
        <Table<Client & Record<string, unknown>>
          columns={columns}
          data={clients as (Client & Record<string, unknown>)[]}
          loading={isLoading}
          emptyMessage="Нет клиентов. Добавьте первого клиента."
          rowKey={(c) => c.id}
        />
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Добавить клиента"
      >
        <form
          className={styles.modalForm}
          onSubmit={handleSubmit((data) => createMutation.mutate(data))}
        >
          <Input
            label="Instagram Account ID"
            error={errors.igAccountId?.message}
            {...register('igAccountId')}
          />
          <Input
            label="Instagram Username"
            error={errors.igUsername?.message}
            placeholder="my_shop"
            {...register('igUsername')}
          />
          <Input
            label="Instagram Access Token"
            error={errors.igAccessToken?.message}
            {...register('igAccessToken')}
          />
          <Input
            label="Название магазина"
            error={errors.shopName?.message}
            {...register('shopName')}
          />
          <Textarea
            label="Описание магазина"
            {...register('shopDescription')}
          />
          <Textarea
            label="Контакты магазина"
            {...register('shopContacts')}
          />
          <div className={styles.modalActions}>
            <Button
              variant="secondary"
              type="button"
              onClick={() => setModalOpen(false)}
            >
              Отмена
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Создать
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
