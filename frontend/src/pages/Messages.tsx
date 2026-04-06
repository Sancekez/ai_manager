import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getConversations,
  getMessages,
  updateConversation,
} from '../api/conversations.api';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Spinner } from '../components/ui/Spinner';
import { useToast } from '../hooks/useToast';
import { formatTime, formatRelative } from '../utils/date';
import type { Conversation, Message, ConversationFilters } from '../types';
import styles from './Messages.module.css';

type Filter = 'all' | 'off_hours' | 'handed_off';

export function Messages() {
  const { clientId, id: conversationId } = useParams<{
    clientId: string;
    id: string;
  }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [filter, setFilter] = useState<Filter>('all');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const filters: ConversationFilters = {};
  if (filter === 'off_hours') filters.hours = 'off_hours';
  if (filter === 'handed_off') filters.status = 'HANDED_OFF';

  const { data: convData, isLoading: convLoading } = useQuery({
    queryKey: ['conversations', clientId, filter],
    queryFn: () => getConversations(clientId!, filters),
    enabled: !!clientId,
  });

  const conversations = convData?.data ?? [];

  const { data: msgData, isLoading: msgLoading } = useQuery({
    queryKey: ['messages', clientId, conversationId],
    queryFn: () => getMessages(clientId!, conversationId!),
    enabled: !!clientId && !!conversationId,
  });

  const messages = msgData?.data ?? [];

  const selectedConv = conversations.find(
    (c: Conversation) => c.id === conversationId
  );

  const resolveMutation = useMutation({
    mutationFn: () =>
      updateConversation(clientId!, conversationId!, { status: 'RESOLVED' }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['conversations', clientId],
      });
      addToast('Диалог отмечен как решённый', 'success');
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function selectConversation(conv: Conversation) {
    navigate(`/clients/${clientId}/conversations/${conv.id}`);
  }

  return (
    <div className={styles.page}>
      <div className={styles.listPanel}>
        <div className={styles.filters}>
          {(['all', 'off_hours', 'handed_off'] as Filter[]).map((f) => (
            <button
              key={f}
              className={`${styles.filterBtn} ${filter === f ? styles.filterBtnActive : ''}`}
              onClick={() => setFilter(f)}
            >
              {f === 'all'
                ? 'Все'
                : f === 'off_hours'
                  ? 'Ночные'
                  : 'Переданные'}
            </button>
          ))}
        </div>

        <ul className={styles.convList}>
          {convLoading && (
            <li style={{ textAlign: 'center', padding: 20 }}>
              <Spinner />
            </li>
          )}
          {!convLoading && conversations.length === 0 && (
            <li style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>
              Нет диалогов
            </li>
          )}
          {conversations.map((conv: Conversation) => (
            <li
              key={conv.id}
              className={`${styles.convItem} ${conv.id === conversationId ? styles.convItemActive : ''}`}
              onClick={() => selectConversation(conv)}
            >
              <div className={styles.convUser}>{conv.igUserId}</div>
              <div className={styles.convPreview}>
                {conv.lastMessage?.content ?? 'Нет сообщений'}
              </div>
              <div className={styles.convMeta}>
                <span className={styles.convTime}>
                  {formatRelative(conv.updatedAt)}
                </span>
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
            </li>
          ))}
        </ul>
      </div>

      <div className={styles.chatPanel}>
        {conversationId ? (
          <>
            <div className={styles.chatHeader}>
              <div>
                <strong>{selectedConv?.igUserId ?? 'Диалог'}</strong>
                {selectedConv && (
                  <>
                    {' '}
                    <Badge
                      variant={
                        selectedConv.status === 'RESOLVED'
                          ? 'success'
                          : selectedConv.status === 'HANDED_OFF'
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {selectedConv.status}
                    </Badge>
                  </>
                )}
              </div>
              {selectedConv && selectedConv.status !== 'RESOLVED' && (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={resolveMutation.isPending}
                  onClick={() => resolveMutation.mutate()}
                >
                  Отметить решённым
                </Button>
              )}
            </div>

            <div className={styles.chatMessages}>
              {msgLoading && <Spinner />}
              {messages.map((msg: Message) => (
                <div
                  key={msg.id}
                  className={`${styles.message} ${
                    msg.role === 'USER'
                      ? styles.messageUser
                      : msg.role === 'BOT'
                        ? styles.messageBot
                        : styles.messageHuman
                  }`}
                >
                  {msg.role !== 'USER' && (
                    <div className={styles.messageRole}>
                      {msg.role === 'BOT' ? 'Бот' : 'Менеджер'}
                    </div>
                  )}
                  <div>{msg.content}</div>
                  <div className={styles.messageTime}>
                    {formatTime(msg.createdAt)}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          </>
        ) : (
          <div className={styles.chatEmpty}>
            Выберите диалог из списка
          </div>
        )}
      </div>
    </div>
  );
}
