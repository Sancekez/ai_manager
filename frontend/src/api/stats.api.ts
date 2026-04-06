import apiClient from './client';
import type { StatsResponse } from '../types';

export async function getStats(clientId: string, period: '7d' | '30d'): Promise<StatsResponse> {
  const { data } = await apiClient.get<StatsResponse>(
    `/api/clients/${clientId}/stats`,
    { params: { period } }
  );
  return data;
}
