import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { getClient, updateClient } from '../api/clients.api';
import { getFaqs, createFaq, deleteFaq, toggleFaq, updateFaq } from '../api/faq.api';
import { getStats } from '../api/stats.api';
import { getConversations } from '../api/conversations.api';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Textarea } from '../components/ui/Textarea';
import { Select } from '../components/ui/Select';
import { Toggle } from '../components/ui/Toggle';
import { Spinner } from '../components/ui/Spinner';
import { Badge } from '../components/ui/Badge';
import { Table } from '../components/ui/Table';
import { StatsCard } from '../components/charts/StatsCard';
import { HourlyChart } from '../components/charts/HourlyChart';
import { EmptyState } from '../components/ui/EmptyState';
import { useToast } from '../hooks/useToast';
import { formatRelative } from '../utils/date';
import type { Faq, Conversation } from '../types';
import styles from './ClientDetail.module.css';

type TabType = 'settings' | 'faq' | 'stats' | 'conversations';

const settingsSchema = z.object({
  botName: z.string().min(1, 'Обязательное поле'),
  shopName: z.string().min(1, 'Обязательное поле'),
  shopDescription: z.string().optional(),
  shopContacts: z.string().optional(),
  workdayStart: z.string(),
  workdayEnd: z.string(),
  plan: z.enum(['TRIAL', 'STARTER', 'PRO']),
});

type SettingsFormRaw = z.infer<typeof settingsSchema>;

interface SettingsForm extends Omit<SettingsFormRaw, 'workdayStart' | 'workdayEnd'> {
  workdayStart: string;
  workdayEnd: string;
}

const addFaqSchema = z.object({
  question: z.string().min(1, 'Обязательное поле'),
  answer: z.string().min(1, 'Обязательное поле'),
  priority: z.string(),
});

type AddFaqForm = z.infer<typeof addFaqSchema>;

export function ClientDetail() {
  const { id } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<TabType>('settings');
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [statsPeriod, setStatsPeriod] = useState<'7d' | '30d'>('7d');
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const { data: client, isLoading } = useQuery({
    queryKey: ['client', id],
    queryFn: () => getClient(id!),
    enabled: !!id,
  });

  if (isLoading || !client) {
    return (
      <div style={{ textAlign: 'center', padding: '48px' }}>
        <Spinner />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headerInfo}>
          <h1>@{client.igUsername}</h1>
          <Badge
            variant={client.botEnabled ? 'success' : 'neutral'}
          >
            {client.botEnabled ? 'Бот вкл' : 'Бот выкл'}
          </Badge>
        </div>
      </div>

      <div className={styles.tabs}>
        {(['settings', 'faq', 'stats', 'conversations'] as TabType[]).map(
          (tab) => (
            <button
              key={tab}
              className={`${styles.tab} ${activeTab === tab ? styles.tabActive : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab === 'settings'
                ? 'Настройки'
                : tab === 'faq'
                  ? 'FAQ'
                  : tab === 'stats'
                    ? 'Статистика'
                    : 'Диалоги'}
            </button>
          )
        )}
      </div>

      {activeTab === 'settings' && (
        <SettingsTab clientId={id!} client={client} queryClient={queryClient} addToast={addToast} />
      )}
      {activeTab === 'faq' && (
        <FaqTab
          clientId={id!}
          queryClient={queryClient}
          addToast={addToast}
          editingFaqId={editingFaqId}
          setEditingFaqId={setEditingFaqId}
        />
      )}
      {activeTab === 'stats' && (
        <StatsTab clientId={id!} period={statsPeriod} setPeriod={setStatsPeriod} />
      )}
      {activeTab === 'conversations' && <ConversationsTab clientId={id!} />}
    </div>
  );
}

function SettingsTab({
  clientId,
  client,
  queryClient,
  addToast,
}: {
  clientId: string;
  client: { botName: string; botEnabled: boolean; offHoursOnly: boolean; workdayStart: number; workdayEnd: number; shopName: string; shopDescription: string | null; shopContacts: string | null; plan: 'TRIAL' | 'STARTER' | 'PRO' };
  queryClient: ReturnType<typeof useQueryClient>;
  addToast: (msg: string, variant: 'success' | 'danger' | 'warning' | 'neutral') => void;
}) {
  const [botEnabled, setBotEnabled] = useState(client.botEnabled);
  const [offHoursOnly, setOffHoursOnly] = useState(client.offHoursOnly);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SettingsForm>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      botName: client.botName,
      shopName: client.shopName,
      shopDescription: client.shopDescription ?? '',
      shopContacts: client.shopContacts ?? '',
      workdayStart: String(client.workdayStart),
      workdayEnd: String(client.workdayEnd),
      plan: client.plan,
    },
  });

  const mutation = useMutation({
    mutationFn: (data: SettingsForm) =>
      updateClient(clientId, {
        ...data,
        workdayStart: Number(data.workdayStart),
        workdayEnd: Number(data.workdayEnd),
        botEnabled,
        offHoursOnly,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['client', clientId] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      addToast('Настройки сохранены', 'success');
    },
    onError: () => {
      addToast('Ошибка сохранения', 'danger');
    },
  });

  return (
    <Card>
      <form
        className={styles.settingsForm}
        onSubmit={handleSubmit((data) => mutation.mutate(data))}
      >
        <Input
          label="Имя бота"
          error={errors.botName?.message}
          {...register('botName')}
        />

        <div className={styles.toggleRow}>
          <Toggle
            checked={botEnabled}
            onChange={setBotEnabled}
            label="Бот активен"
          />
        </div>

        <div className={styles.toggleRow}>
          <Toggle
            checked={offHoursOnly}
            onChange={setOffHoursOnly}
            label="Только нерабочее время"
          />
        </div>

        <div className={styles.timeRow}>
          <Select label="Рабочий день с" {...register('workdayStart')}>
            {Array.from({ length: 24 }, (_, i) => (
              <option key={i} value={i}>
                {i}:00
              </option>
            ))}
          </Select>
          <Select label="до" {...register('workdayEnd')}>
            {Array.from({ length: 24 }, (_, i) => (
              <option key={i} value={i}>
                {i}:00
              </option>
            ))}
          </Select>
        </div>

        <Select label="Тариф" {...register('plan')}>
          <option value="TRIAL">Trial</option>
          <option value="STARTER">Starter</option>
          <option value="PRO">Pro</option>
        </Select>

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

        <Button type="submit" loading={mutation.isPending}>
          Сохранить
        </Button>
      </form>
    </Card>
  );
}

function FaqTab({
  clientId,
  queryClient,
  addToast,
  editingFaqId,
  setEditingFaqId,
}: {
  clientId: string;
  queryClient: ReturnType<typeof useQueryClient>;
  addToast: (msg: string, variant: 'success' | 'danger' | 'warning' | 'neutral') => void;
  editingFaqId: string | null;
  setEditingFaqId: (id: string | null) => void;
}) {
  const { data: faqs = [], isLoading } = useQuery({
    queryKey: ['faqs', clientId],
    queryFn: () => getFaqs(clientId),
  });

  const addMutation = useMutation({
    mutationFn: (data: AddFaqForm) =>
      createFaq(clientId, { ...data, priority: Number(data.priority) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faqs', clientId] });
      addFaqReset();
      addToast('FAQ добавлен', 'success');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (faqId: string) => deleteFaq(clientId, faqId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faqs', clientId] });
      addToast('FAQ удалён', 'success');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (faqId: string) => toggleFaq(clientId, faqId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faqs', clientId] });
    },
  });

  const editMutation = useMutation({
    mutationFn: ({ faqId, data }: { faqId: string; data: AddFaqForm }) =>
      updateFaq(clientId, faqId, { ...data, priority: Number(data.priority) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faqs', clientId] });
      setEditingFaqId(null);
      addToast('FAQ обновлён', 'success');
    },
  });

  const {
    register: addFaqRegister,
    handleSubmit: addFaqHandleSubmit,
    reset: addFaqReset,
    formState: { errors: addFaqErrors },
  } = useForm<AddFaqForm>({
    resolver: zodResolver(addFaqSchema),
    defaultValues: { priority: '0' },
  });

  if (isLoading) {
    return <Spinner />;
  }

  return (
    <div>
      <div className={styles.faqList}>
        {faqs.map((faq: Faq) => (
          <div
            key={faq.id}
            className={`${styles.faqItem} ${!faq.isActive ? styles.faqItemInactive : ''}`}
          >
            {editingFaqId === faq.id ? (
              <EditFaqInline
                faq={faq}
                onSave={(data) =>
                  editMutation.mutate({ faqId: faq.id, data })
                }
                onCancel={() => setEditingFaqId(null)}
                isPending={editMutation.isPending}
              />
            ) : (
              <>
                <div className={styles.faqQuestion}>Q: {faq.question}</div>
                <div className={styles.faqAnswer}>A: {faq.answer}</div>
                <div className={styles.faqActions}>
                  <Toggle
                    checked={faq.isActive}
                    onChange={() => toggleMutation.mutate(faq.id)}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingFaqId(faq.id)}
                  >
                    Редактировать
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => deleteMutation.mutate(faq.id)}
                  >
                    Удалить
                  </Button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      <div className={styles.addFaqForm} style={{ marginTop: 16 }}>
        <h3>Добавить FAQ</h3>
        <form
          onSubmit={addFaqHandleSubmit((data) => addMutation.mutate(data))}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <Input
            label="Вопрос"
            error={addFaqErrors.question?.message}
            {...addFaqRegister('question')}
          />
          <Textarea
            label="Ответ"
            error={addFaqErrors.answer?.message}
            {...addFaqRegister('answer')}
          />
          <Input
            label="Приоритет"
            type="number"
            error={addFaqErrors.priority?.message}
            {...addFaqRegister('priority')}
          />
          <div className={styles.addFaqActions}>
            <Button type="submit" loading={addMutation.isPending}>
              Добавить
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditFaqInline({
  faq,
  onSave,
  onCancel,
  isPending,
}: {
  faq: Faq;
  onSave: (data: AddFaqForm) => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AddFaqForm>({
    resolver: zodResolver(addFaqSchema),
    defaultValues: {
      question: faq.question,
      answer: faq.answer,
      priority: String(faq.priority),
    },
  });

  return (
    <form
      onSubmit={handleSubmit(onSave)}
      style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
    >
      <Input label="Вопрос" error={errors.question?.message} {...register('question')} />
      <Textarea label="Ответ" error={errors.answer?.message} {...register('answer')} />
      <Input
        label="Приоритет"
        type="number"
        error={errors.priority?.message}
        {...register('priority')}
      />
      <div style={{ display: 'flex', gap: 6 }}>
        <Button type="submit" size="sm" loading={isPending}>
          Сохранить
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </form>
  );
}

function StatsTab({
  clientId,
  period,
  setPeriod,
}: {
  clientId: string;
  period: '7d' | '30d';
  setPeriod: (p: '7d' | '30d') => void;
}) {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['stats', clientId, period],
    queryFn: () => getStats(clientId, period),
  });

  if (isLoading) {
    return <Spinner />;
  }

  if (!stats) {
    return <EmptyState title="Нет данных" />;
  }

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', gap: 4 }}>
        <Button
          variant={period === '7d' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setPeriod('7d')}
        >
          7 дней
        </Button>
        <Button
          variant={period === '30d' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setPeriod('30d')}
        >
          30 дней
        </Button>
      </div>

      <div className={styles.statsGrid}>
        <StatsCard value={stats.summary.totalMessages} label="Всего сообщений" />
        <StatsCard
          value={stats.summary.botAnswered}
          label="Ответил бот"
          extra={`${stats.summary.botRate}%`}
        />
        <StatsCard
          value={stats.summary.offHoursMessages}
          label="Нерабочее время"
          extra={`${stats.summary.offHoursRate}%`}
        />
        <StatsCard value={stats.summary.handoffCount} label="Handoff" />
      </div>

      <Card title="Активность по часам">
        <HourlyChart data={stats.hourlyDistribution} />
      </Card>
    </div>
  );
}

function ConversationsTab({ clientId }: { clientId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['conversations', clientId],
    queryFn: () => getConversations(clientId),
  });

  const conversations = data?.data ?? [];

  const columns = [
    { key: 'igUserId', header: 'Пользователь' },
    {
      key: 'status',
      header: 'Статус',
      render: (c: Conversation) => (
        <Badge
          variant={
            c.status === 'RESOLVED'
              ? 'success'
              : c.status === 'HANDED_OFF'
                ? 'warning'
                : 'neutral'
          }
        >
          {c.status}
        </Badge>
      ),
    },
    {
      key: 'messages',
      header: 'Сообщений',
      render: (c: Conversation) => c._count?.messages ?? 0,
    },
    {
      key: 'updatedAt',
      header: 'Обновлён',
      render: (c: Conversation) => formatRelative(c.updatedAt),
    },
    {
      key: 'actions',
      header: '',
      render: (c: Conversation) => (
        <Link to={`/clients/${clientId}/conversations/${c.id}`}>
          <Button variant="ghost" size="sm">
            Открыть
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className={styles.convTable}>
      <Table<Conversation & Record<string, unknown>>
        columns={columns}
        data={conversations as (Conversation & Record<string, unknown>)[]}
        loading={isLoading}
        emptyMessage="Нет диалогов"
        rowKey={(c) => c.id}
      />
    </div>
  );
}
