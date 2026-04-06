import apiClient from './client';
import type { Conversation, Message, PaginatedResponse, ConversationFilters } from '../types';

export async function getConversations(
  clientId: string,
  filters?: ConversationFilters
): Promise<PaginatedResponse<Conversation>> {
  const { data } = await apiClient.get<PaginatedResponse<Conversation>>(
    `/api/clients/${clientId}/conversations`,
    { params: filters }
  );
  return data;
}

export async function getMessages(
  clientId: string,
  conversationId: string,
  page = 1,
  limit = 50
): Promise<PaginatedResponse<Message>> {
  const { data } = await apiClient.get<PaginatedResponse<Message>>(
    `/api/clients/${clientId}/conversations/${conversationId}/messages`,
    { params: { page, limit } }
  );
  return data;
}

export async function updateConversation(
  clientId: string,
  conversationId: string,
  payload: { status: 'OPEN' | 'RESOLVED' }
): Promise<Conversation> {
  const { data } = await apiClient.patch<Conversation>(
    `/api/clients/${clientId}/conversations/${conversationId}`,
    payload
  );
  return data;
}
