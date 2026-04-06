import { prismaMock } from './__mocks__/prisma';

// Mock prisma
jest.mock('../src/config/database', () => ({
  prisma: prismaMock,
}));

// Mock redis
jest.mock('../src/config/redis', () => ({
  redis: {
    on: jest.fn(),
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    quit: jest.fn(),
    disconnect: jest.fn(),
  },
  bullMQConnection: { connection: { host: 'localhost', port: 6379 } },
}));

import request from 'supertest';
import { app } from '../src/app';
import {
  createMockClient,
  createMockDailyStats,
  generateTestAccessToken,
} from './helpers';

describe('Stats Module', () => {
  const userId = 'test-user-id';
  const clientId = 'test-client-id';
  const token = generateTestAccessToken(userId);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ============================================
  // GET /api/clients/:clientId/stats
  // ============================================
  describe('GET /api/clients/:clientId/stats', () => {
    it('should return stats with correct structure for 7d period', async () => {
      const mockClient = createMockClient({ id: clientId, userId });
      prismaMock.client.findFirst.mockResolvedValue(mockClient);

      const mockStats = [
        createMockDailyStats({
          date: new Date('2025-01-14'),
          totalMessages: 30,
          botMessages: 25,
          humanMessages: 5,
          offHoursMessages: 20,
          offHoursBotReplies: 18,
          handoffCount: 2,
          newConversations: 4,
          avgResponseMs: 1100,
        }),
        createMockDailyStats({
          date: new Date('2025-01-15'),
          totalMessages: 50,
          botMessages: 40,
          humanMessages: 10,
          offHoursMessages: 30,
          offHoursBotReplies: 25,
          handoffCount: 3,
          newConversations: 5,
          avgResponseMs: 1200,
        }),
      ];

      prismaMock.dailyStats.findMany.mockResolvedValue(mockStats);

      // Mock messages for hourly distribution
      prismaMock.message.findMany.mockResolvedValue([
        { role: 'BOT', createdAt: new Date('2025-01-15T02:00:00Z') },
        { role: 'BOT', createdAt: new Date('2025-01-15T02:30:00Z') },
        { role: 'USER', createdAt: new Date('2025-01-15T14:00:00Z') },
        { role: 'BOT', createdAt: new Date('2025-01-15T14:05:00Z') },
        { role: 'HUMAN', createdAt: new Date('2025-01-15T16:00:00Z') },
      ]);

      const res = await request(app)
        .get(`/api/clients/${clientId}/stats`)
        .query({ period: '7d' })
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);

      // Check summary structure
      expect(res.body).toHaveProperty('summary');
      expect(res.body.summary).toHaveProperty('totalMessages');
      expect(res.body.summary).toHaveProperty('botAnswered');
      expect(res.body.summary).toHaveProperty('humanAnswered');
      expect(res.body.summary).toHaveProperty('offHoursMessages');
      expect(res.body.summary).toHaveProperty('offHoursAnswered');
      expect(res.body.summary).toHaveProperty('handoffCount');
      expect(res.body.summary).toHaveProperty('newConversations');
      expect(res.body.summary).toHaveProperty('avgResponseMs');
      expect(res.body.summary).toHaveProperty('botRate');
      expect(res.body.summary).toHaveProperty('offHoursRate');

      // Verify calculated values
      expect(res.body.summary.totalMessages).toBe(80); // 30 + 50
      expect(res.body.summary.botAnswered).toBe(65); // 25 + 40
      expect(res.body.summary.humanAnswered).toBe(15); // 5 + 10

      // Check hourlyDistribution
      expect(res.body).toHaveProperty('hourlyDistribution');
      expect(res.body.hourlyDistribution).toHaveLength(24);
      res.body.hourlyDistribution.forEach((h: { hour: number; bot: number; human: number }) => {
        expect(h).toHaveProperty('hour');
        expect(h).toHaveProperty('bot');
        expect(h).toHaveProperty('human');
        expect(h.hour).toBeGreaterThanOrEqual(0);
        expect(h.hour).toBeLessThanOrEqual(23);
      });

      // Check dailyTrend
      expect(res.body).toHaveProperty('dailyTrend');
      expect(Array.isArray(res.body.dailyTrend)).toBe(true);

      // Check topMetrics
      expect(res.body).toHaveProperty('topMetrics');
      expect(res.body.topMetrics).toHaveProperty('bestDay');
      expect(res.body.topMetrics).toHaveProperty('worstDay');
      expect(res.body.topMetrics).toHaveProperty('peakHour');
    });

    it('should return stats for 30d period', async () => {
      const mockClient = createMockClient({ id: clientId, userId });
      prismaMock.client.findFirst.mockResolvedValue(mockClient);
      prismaMock.dailyStats.findMany.mockResolvedValue([]);
      prismaMock.message.findMany.mockResolvedValue([]);

      const res = await request(app)
        .get(`/api/clients/${clientId}/stats`)
        .query({ period: '30d' })
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('summary');
      expect(res.body).toHaveProperty('hourlyDistribution');
      expect(res.body.hourlyDistribution).toHaveLength(24);
    });

    it('should default to 7d if period not specified', async () => {
      const mockClient = createMockClient({ id: clientId, userId });
      prismaMock.client.findFirst.mockResolvedValue(mockClient);
      prismaMock.dailyStats.findMany.mockResolvedValue([]);
      prismaMock.message.findMany.mockResolvedValue([]);

      const res = await request(app)
        .get(`/api/clients/${clientId}/stats`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('summary');
    });

    it('should return 404 for non-existent client', async () => {
      prismaMock.client.findFirst.mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/clients/nonexistent-id/stats`)
        .query({ period: '7d' })
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
    });

    it('should return 403 for client owned by another user', async () => {
      prismaMock.client.findFirst.mockResolvedValue(
        createMockClient({ id: clientId, userId: 'another-user-id' }),
      );

      const res = await request(app)
        .get(`/api/clients/${clientId}/stats`)
        .query({ period: '7d' })
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(403);
    });

    it('should return zero values when no stats exist', async () => {
      const mockClient = createMockClient({ id: clientId, userId });
      prismaMock.client.findFirst.mockResolvedValue(mockClient);
      prismaMock.dailyStats.findMany.mockResolvedValue([]);
      prismaMock.message.findMany.mockResolvedValue([]);

      const res = await request(app)
        .get(`/api/clients/${clientId}/stats`)
        .query({ period: '7d' })
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.summary.totalMessages).toBe(0);
      expect(res.body.summary.botRate).toBe(0);
      expect(res.body.summary.offHoursRate).toBe(0);
      expect(res.body.dailyTrend).toHaveLength(0);
    });

    it('should return 401 without auth token', async () => {
      const res = await request(app)
        .get(`/api/clients/${clientId}/stats`)
        .query({ period: '7d' });

      expect(res.status).toBe(401);
    });
  });
});
