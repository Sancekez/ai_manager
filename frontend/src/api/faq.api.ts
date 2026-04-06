import apiClient from './client';
import type { Faq } from '../types';

export async function getFaqs(clientId: string): Promise<Faq[]> {
  const { data } = await apiClient.get<Faq[]>(`/api/clients/${clientId}/faq`);
  return data;
}

export interface CreateFaqPayload {
  question: string;
  answer: string;
  priority: number;
}

export async function createFaq(clientId: string, payload: CreateFaqPayload): Promise<Faq> {
  const { data } = await apiClient.post<Faq>(`/api/clients/${clientId}/faq`, payload);
  return data;
}

export interface UpdateFaqPayload {
  question?: string;
  answer?: string;
  priority?: number;
}

export async function updateFaq(clientId: string, id: string, payload: UpdateFaqPayload): Promise<Faq> {
  const { data } = await apiClient.patch<Faq>(`/api/clients/${clientId}/faq/${id}`, payload);
  return data;
}

export async function deleteFaq(clientId: string, id: string): Promise<void> {
  await apiClient.delete(`/api/clients/${clientId}/faq/${id}`);
}

export async function toggleFaq(clientId: string, id: string): Promise<Faq> {
  const { data } = await apiClient.patch<Faq>(`/api/clients/${clientId}/faq/${id}/toggle`);
  return data;
}
