import crypto from 'crypto';
import { prismaMock } from './__mocks__/prisma';

// Mock prisma
jest.mock('../src/config/database', () => ({
  prisma: prismaMock,
}));

// Mock redis with custom set behavior
const mockRedisSet = jest.fn().mockResolvedValue('OK');
jest.mock('../src/config/redis', () => ({
  redis: {
    on: jest.fn(),
    get: jest.fn().mockResolvedValue(null),
    set: mockRedisSet,
    del: jest.fn().mockResolvedValue(1),
    quit: jest.fn().mockResolvedValue('OK'),
    disconnect: jest.fn(),
  },
  bullMQConnection: { connection: { host: 'localhost', port: 6379 } },
}));

import request from 'supertest';
import { app } from '../src/app';
import { createMockClient } from './helpers';

const META_APP_SECRET = process.env.META_APP_SECRET!;
const VERIFY_TOKEN = process.env.META_WEBHOOK_VERIFY_TOKEN!;

function createWebhookSignature(body: string): string {
  const hmac = crypto.createHmac('sha256', META_APP_SECRET).update(body).digest('hex');
  return `sha256=${hmac}`;
}

describe('Webhook Module', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRedisSet.mockResolvedValue('OK'); // NX returns truthy = not duplicate
  });

  // ============================================
  // GET /api/webhook (verification)
  // ============================================
  describe('GET /api/webhook', () => {
    it('should return hub.challenge when verify_token is correct', async () => {
      const res = await request(app)
        .get('/api/webhook')
        .query({
          'hub.mode': 'subscribe',
          'hub.verify_token': VERIFY_TOKEN,
          'hub.challenge': 'test_challenge_string',
        });

      expect(res.status).toBe(200);
      expect(res.text).toBe('test_challenge_string');
    });

    it('should return 403 when verify_token is incorrect', async () => {
      const res = await request(app)
        .get('/api/webhook')
        .query({
          'hub.mode': 'subscribe',
          'hub.verify_token': 'wrong_token',
          'hub.challenge': 'test_challenge_string',
        });

      expect(res.status).toBe(403);
    });

    it('should return 403 when hub.mode is not subscribe', async () => {
      const res = await request(app)
        .get('/api/webhook')
        .query({
          'hub.mode': 'unsubscribe',
          'hub.verify_token': VERIFY_TOKEN,
          'hub.challenge': 'test_challenge_string',
        });

      expect(res.status).toBe(403);
    });
  });

  // ============================================
  // POST /api/webhook (message handling)
  // ============================================
  describe('POST /api/webhook', () => {
    it('should return 200 immediately on valid webhook payload', async () => {
      const mockClient = createMockClient();
      prismaMock.client.findFirst.mockResolvedValue(mockClient);

      const body = {
        object: 'instagram',
        entry: [
          {
            id: 'page_id',
            time: Date.now(),
            messaging: [
              {
                sender: { id: 'ig_user_123' },
                recipient: { id: mockClient.igAccountId },
                timestamp: Date.now(),
                message: { mid: 'mid_123', text: 'Hello' },
              },
            ],
          },
        ],
      };

      const bodyString = JSON.stringify(body);
      const signature = createWebhookSignature(bodyString);

      const res = await request(app)
        .post('/api/webhook')
        .set('X-Hub-Signature-256', signature)
        .set('Content-Type', 'application/json')
        .send(body);

      // Must return 200 immediately
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });

    it('should return 200 even with invalid signature (Meta requirement)', async () => {
      const body = {
        object: 'instagram',
        entry: [
          {
            id: 'page_id',
            time: Date.now(),
            messaging: [
              {
                sender: { id: 'ig_user_123' },
                recipient: { id: 'mock_ig_account_1' },
                timestamp: Date.now(),
                message: { mid: 'mid_invalid', text: 'Hello' },
              },
            ],
          },
        ],
      };

      const res = await request(app)
        .post('/api/webhook')
        .set('X-Hub-Signature-256', 'sha256=invalid_signature_here')
        .set('Content-Type', 'application/json')
        .send(body);

      // Still 200 — Meta requires immediate 200
      expect(res.status).toBe(200);
    });

    it('should skip echo messages (is_echo = true)', async () => {
      const body = {
        object: 'instagram',
        entry: [
          {
            id: 'page_id',
            time: Date.now(),
            messaging: [
              {
                sender: { id: 'ig_user_123' },
                recipient: { id: 'mock_ig_account_1' },
                timestamp: Date.now(),
                message: { mid: 'mid_echo', text: 'Echo', is_echo: true },
              },
            ],
          },
        ],
      };

      const bodyString = JSON.stringify(body);
      const signature = createWebhookSignature(bodyString);

      const res = await request(app)
        .post('/api/webhook')
        .set('X-Hub-Signature-256', signature)
        .set('Content-Type', 'application/json')
        .send(body);

      expect(res.status).toBe(200);
      // Echo message should not trigger client lookup
      // (processMessagingEvent returns early for echo)
    });

    it('should handle message for non-existent client silently (200, no error)', async () => {
      prismaMock.client.findFirst.mockResolvedValue(null);
      mockRedisSet.mockResolvedValue('OK');

      const body = {
        object: 'instagram',
        entry: [
          {
            id: 'page_id',
            time: Date.now(),
            messaging: [
              {
                sender: { id: 'ig_user_123' },
                recipient: { id: 'nonexistent_account' },
                timestamp: Date.now(),
                message: { mid: 'mid_noexist', text: 'Hello' },
              },
            ],
          },
        ],
      };

      const bodyString = JSON.stringify(body);
      const signature = createWebhookSignature(bodyString);

      const res = await request(app)
        .post('/api/webhook')
        .set('X-Hub-Signature-256', signature)
        .set('Content-Type', 'application/json')
        .send(body);

      // 200 returned immediately, no crash
      expect(res.status).toBe(200);
    });

    it('should handle payload without messaging events', async () => {
      const body = {
        object: 'instagram',
        entry: [
          {
            id: 'page_id',
            time: Date.now(),
            // no messaging field
          },
        ],
      };

      const bodyString = JSON.stringify(body);
      const signature = createWebhookSignature(bodyString);

      const res = await request(app)
        .post('/api/webhook')
        .set('X-Hub-Signature-256', signature)
        .set('Content-Type', 'application/json')
        .send(body);

      expect(res.status).toBe(200);
    });
  });
});
