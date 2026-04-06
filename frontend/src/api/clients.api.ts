import apiClient from './client';
import type { Client } from '../types';

export async function getClients(): Promise<Client[]> {
  const { data } = await apiClient.get<Client[]>('/api/clients');
  return data;
}

export async function getClient(id: string): Promise<Client> {
  const { data } = await apiClient.get<Client>(`/api/clients/${id}`);
  return data;
}

export interface CreateClientPayload {
  igAccountId: string;
  igUsername: string;
  igAccessToken: string;
  shopName: string;
  shopDescription?: string;
  shopContacts?: string;
}

export async function createClient(payload: CreateClientPayload): Promise<Client> {
  const { data } = await apiClient.post<Client>('/api/clients', payload);
  return data;
}

export interface UpdateClientPayload {
  botEnabled?: boolean;
  botName?: string;
  offHoursOnly?: boolean;
  workdayStart?: number;
  workdayEnd?: number;
  shopName?: string;
  shopDescription?: string;
  shopContacts?: string;
  plan?: 'TRIAL' | 'STARTER' | 'PRO';
}

export async function updateClient(id: string, payload: UpdateClientPayload): Promise<Client> {
  const { data } = await apiClient.patch<Client>(`/api/clients/${id}`, payload);
  return data;
}

export async function deleteClient(id: string): Promise<void> {
  await apiClient.delete(`/api/clients/${id}`);
}

export async function toggleBot(id: string): Promise<{ botEnabled: boolean }> {
  const { data } = await apiClient.patch<{ botEnabled: boolean }>(`/api/clients/${id}/toggle-bot`);
  return data;
}
