import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getStats } from '../api/stats.api';
import { getClients } from '../api/clients.api';
import { getConversations } from '../api/conversations.api';
import { useClientStore } from '../store/clientStore';
import { StatsCard } from '../components/charts/StatsCard';
import { HourlyChart } from '../components/charts/HourlyChart';
import { Card } from '../components/ui/Card';
import { Table } from '../components/ui/Table';
import { Badge } from '../components/ui/Badge';
import { Spinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';
import { formatDate, formatRelative } from '../utils/date';
import type { DailyStats, Conversation } from '../types';
import styles from './Dashboard.module.css';

type Period = '7d' | '30d';

export function Dashboard() {
  const [period, setPeriod] = useState<Period>('7d');
  const { selectedClientId, setSelectedClientId } = useClientStore();

  const { data: clients } = useQuery({
    queryKey: ['clients'],
    queryFn: getClients,
  });

  useEffect(() => {
    if (!selectedClientId && clients && clients.length > 0) {
      setSelectedClientId(clients[0].id);
    }
  }, [clients, selectedClientId, setSelectedClientId]);

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['stats', selectedClientId, period],
    queryFn: () => getStats(selectedClientId!, period),
    enabled: !!selectedClientId,
  });

  const { data: conversations } = useQuery({
    queryKey: ['conversations', selectedClientId, 'recent'],
    queryFn: () => getConversations(selectedClientId!, { limit: 5 }),
    enabled: !!selectedClientId,
  });

  if (!selectedClientId) {
    return (
      <EmptyState
        title="Выберите клиента"
        description="Выберите клиента в правом верхнем углу для просмотра статистики"
      />
    );
  }

  if (statsLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '48px' }}>
        <Spinner />
      </div>
    );
  }

  const dailyColumns = [
    { key: 'date', header: 'Дата', render: (r: DailyStats) => formatDate(r.date) },
    { key: 'totalMessages', header: 'Сообщений' },
    { key: 'botMessages', header: 'Бот' },
    { key: 'humanMessages', header: 'Менеджер' },
    {
      key: 'rate',
      header: 'Конверсия бота',
      render: (r: DailyStats) =>
        r.totalMessages > 0
          ? `${Math.round((r.botMessages / r.totalMessages) * 100)}%`
          : '0%',
    },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <h1>Dashboard</h1>
        <div className={styles.periodButtons}>
          <button
            className={`${styles.periodBtn} ${period === '7d' ? styles.periodBtnActive : ''}`}
            onClick={() => setPeriod('7d')}
          >
            7 дней
          </button>
          <button
            className={`${styles.periodBtn} ${period === '30d' ? styles.periodBtnActive : ''}`}
            onClick={() => setPeriod('30d')}
          >
            30 дней
          </button>
        </div>
      </div>

      <div className={styles.statsGrid}>
        <StatsCard
          value={stats?.summary.totalMessages ?? 0}
          label="Всего сообщений"
        />
        <StatsCard
          value={stats?.summary.botAnswered ?? 0}
          label="Ответил бот"
          extra={`${stats?.summary.botRate ?? 0}% от всех`}
        />
        <StatsCard
          value={stats?.summary.offHoursMessages ?? 0}
          label="В нерабочее время"
          extra={`${stats?.summary.offHoursRate ?? 0}% закрыто ботом`}
        />
        <StatsCard
          value={stats?.summary.handoffCount ?? 0}
          label="Передано менеджеру"
        />
      </div>

      <div className={styles.mainContent}>
        <Card title="Активность по часам">
          {stats?.hourlyDistribution ? (
            <HourlyChart data={stats.hourlyDistribution} />
          ) : (
            <EmptyState title="Нет данных" />
          )}
        </Card>

        <Card title="Последние диалоги">
          {conversations?.data && conversations.data.length > 0 ? (
            <ul className={styles.recentList}>
              {conversations.data.map((conv: Conversation) => (
                <li key={conv.id} className={styles.recentItem}>
                  <Link
                    to={`/clients/${selectedClientId}/conversations/${conv.id}`}
                  >
                    <div className={styles.recentUser}>{conv.igUserId}</div>
                    <div className={styles.recentTime}>
                      {formatRelative(conv.updatedAt)}
                      {' '}
                      <Badge
                        variant={
                          conv.status === 'RESOLVED'
                            ? 'success'
                            : conv.status === 'HANDED_OFF'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {conv.status}
                      </Badge>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Нет диалогов" />
          )}
        </Card>
      </div>

      <Card title="Статистика по дням">
        <Table<DailyStats & Record<string, unknown>>
          columns={dailyColumns}
          data={(stats?.dailyTrend ?? []).map((d) => ({
            ...d,
            id: d.date,
            clientId: selectedClientId,
            botMessages: d.botAnswered,
            humanMessages: d.totalMessages - d.botAnswered,
            offHoursMessages: 0,
            offHoursBotReplies: 0,
            handoffCount: 0,
            newConversations: d.newConversations,
            avgResponseMs: 0,
            totalTokensUsed: 0,
          }))}
          rowKey={(r) => r.date}
          emptyMessage="Нет данных за выбранный период"
        />
      </Card>
    </div>
  );
}
