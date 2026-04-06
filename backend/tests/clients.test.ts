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

// Mock encryption
jest.mock('../src/shared/encryption', () => ({
  encryptToken: jest.fn().mockReturnValue('encrypted_token_data'),
  decryptToken: jest.fn().mockReturnValue('decrypted_token_data'),
}));

import request from 'supertest';
import { app } from '../src/app';
import { createMockClient, createMockUser, generateTestAccessToken } from './helpers';

describe('Clients Module', () => {
  const userId = 'test-user-id';
  const token = generateTestAccessToken(userId);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ============================================
  // GET /api/clients
  // ============================================
  describe('GET /api/clients', () => {
    it('should return list of clients for the authenticated user', async () => {
      const mockClients = [
        {
          ...createMockClient({ userId }),
          dailyStats: [{ totalMessages: 10, botMessages: 8 }],
        },
        {
          ...createMockClient({
            id: 'client-2',
            userId,
            igAccountId: 'mock_ig_2',
            igUsername: 'shop_2',
          }),
          dailyStats: [],
        },
      ];

      prismaMock.client.findMany.mockResolvedValue(mockClients);

      const res = await request(app)
        .get('/api/clients')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body).toHaveLength(2);
      expect(res.body[0]).toHaveProperty('igUsername');
      expect(res.body[0]).toHaveProperty('todayMessages');
      expect(res.body[0]).toHaveProperty('todayBotMessages');
    });

    it('should return 401 without auth token', async () => {
      const res = await request(app).get('/api/clients');
      expect(res.status).toBe(401);
    });
  });

  // ============================================
  // POST /api/clients
  // ============================================
  describe('POST /api/clients', () => {
    it('should create a new client', async () => {
      const input = {
        igAccountId: 'new_ig_account',
        igUsername: 'new_shop',
        igAccessToken: 'new_access_token',
        shopName: 'New Shop',
        shopDescription: 'A new shop',
        shopContacts: '+7 777 999 0000',
      };

      prismaMock.client.findUnique.mockResolvedValue(null); // no existing client
      prismaMock.client.create.mockResolvedValue({
        ...createMockClient({
          igAccountId: input.igAccountId,
          igUsername: input.igUsername,
          shopName: input.shopName,
        }),
      });

      const res = await request(app)
        .post('/api/clients')
        .set('Authorization', `Bearer ${token}`)
        .send(input);

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.igUsername).toBe('new_shop');
      expect(prismaMock.client.create).toHaveBeenCalledTimes(1);
    });

    it('should return 400 if igAccountId already exists', async () => {
      prismaMock.client.findUnique.mockResolvedValue(createMockClient());

      const res = await request(app)
        .post('/api/clients')
        .set('Authorization', `Bearer ${token}`)
        .send({
          igAccountId: 'mock_ig_account_1',
          igUsername: 'dupe_shop',
          igAccessToken: 'token',
          shopName: 'Dupe Shop',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('уже существует');
    });

    it('should return 422 on missing required fields', async () => {
      const res = await request(app)
        .post('/api/clients')
        .set('Authorization', `Bearer ${token}`)
        .send({ igAccountId: 'test' }); // missing other required fields

      expect(res.status).toBe(422);
    });
  });

  // ============================================
  // GET /api/clients/:id
  // ============================================
  describe('GET /api/clients/:id', () => {
    it('should return client detail with recent stats', async () => {
      const mockClient = createMockClient({ userId });

      prismaMock.client.findFirst.mockResolvedValue(mockClient);
      prismaMock.dailyStats.findMany.mockResolvedValue([]);

      const res = await request(app)
        .get(`/api/clients/${mockClient.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('igUsername');
      expect(res.body).toHaveProperty('recentStats');
    });

    it('should return 404 for non-existent client', async () => {
      prismaMock.client.findFirst.mockResolvedValue(null);

      const res = await request(app)
        .get('/api/clients/nonexistent-id')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
    });

    it('should return 403 if client belongs to another user', async () => {
      const otherUserClient = createMockClient({ userId: 'other-user-id' });
      prismaMock.client.findFirst.mockResolvedValue(otherUserClient);

      const res = await request(app)
        .get(`/api/clients/${otherUserClient.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(403);
    });
  });

  // ============================================
  // PATCH /api/clients/:id
  // ============================================
  describe('PATCH /api/clients/:id', () => {
    it('should update client settings', async () => {
      const mockClient = createMockClient({ userId });

      prismaMock.client.findFirst.mockResolvedValue(mockClient);
      prismaMock.client.update.mockResolvedValue({
        ...mockClient,
        botName: 'Updated Bot',
        offHoursOnly: true,
      });

      const res = await request(app)
        .patch(`/api/clients/${mockClient.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ botName: 'Updated Bot', offHoursOnly: true });

      expect(res.status).toBe(200);
      expect(prismaMock.client.update).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================
  // DELETE /api/clients/:id
  // ============================================
  describe('DELETE /api/clients/:id', () => {
    it('should soft delete client', async () => {
      const mockClient = createMockClient({ userId });

      prismaMock.client.findFirst.mockResolvedValue(mockClient);
      prismaMock.client.update.mockResolvedValue({
        ...mockClient,
        deletedAt: new Date(),
        botEnabled: false,
      });

      const res = await request(app)
        .delete(`/api/clients/${mockClient.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      // Verify soft delete (update, not delete)
      expect(prismaMock.client.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            deletedAt: expect.any(Date),
            botEnabled: false,
          }),
        }),
      );
    });

    it('should return 404 for non-existent client', async () => {
      prismaMock.client.findFirst.mockResolvedValue(null);

      const res = await request(app)
        .delete('/api/clients/nonexistent-id')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
    });

    it('should return 403 for client owned by another user', async () => {
      prismaMock.client.findFirst.mockResolvedValue(
        createMockClient({ userId: 'another-user-id' }),
      );

      const res = await request(app)
        .delete('/api/clients/some-client-id')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(403);
    });
  });

  // ============================================
  // PATCH /api/clients/:id/toggle-bot
  // ============================================
  describe('PATCH /api/clients/:id/toggle-bot', () => {
    it('should toggle bot from disabled to enabled', async () => {
      const mockClient = createMockClient({ userId, botEnabled: false });

      prismaMock.client.findFirst.mockResolvedValue(mockClient);
      prismaMock.client.update.mockResolvedValue({
        ...mockClient,
        botEnabled: true,
      });

      const res = await request(app)
        .patch(`/api/clients/${mockClient.id}/toggle-bot`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('botEnabled');
      expect(res.body.botEnabled).toBe(true);
    });

    it('should toggle bot from enabled to disabled', async () => {
      const mockClient = createMockClient({ userId, botEnabled: true });

      prismaMock.client.findFirst.mockResolvedValue(mockClient);
      prismaMock.client.update.mockResolvedValue({
        ...mockClient,
        botEnabled: false,
      });

      const res = await request(app)
        .patch(`/api/clients/${mockClient.id}/toggle-bot`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.botEnabled).toBe(false);
    });
  });
});
