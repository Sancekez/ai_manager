import { prismaMock } from './__mocks__/prisma';

// Mock prisma database module
jest.mock('../src/config/database', () => ({
  prisma: prismaMock,
}));

// Mock redis config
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
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { app } from '../src/app';
import {
  createMockUser,
  createMockSession,
  generateTestAccessToken,
  generateTestRefreshToken,
} from './helpers';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET!;

describe('Auth Module', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ============================================
  // POST /api/auth/login
  // ============================================
  describe('POST /api/auth/login', () => {
    it('should return 200 with tokens on successful login', async () => {
      const hashedPassword = await bcrypt.hash('password123', 4);
      const mockUser = createMockUser({ password: hashedPassword });

      prismaMock.user.findUnique.mockResolvedValue(mockUser);
      prismaMock.session.create.mockResolvedValue(createMockSession());

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@test.com', password: 'password123' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('accessToken');
      expect(res.body).toHaveProperty('refreshToken');
      expect(res.body).toHaveProperty('user');
      expect(res.body.user.email).toBe('admin@test.com');
      expect(res.body.user).not.toHaveProperty('password');

      // Verify tokens are valid JWTs
      const accessPayload = jwt.verify(res.body.accessToken, ACCESS_SECRET) as jwt.JwtPayload;
      expect(accessPayload.id).toBe(mockUser.id);

      const refreshPayload = jwt.verify(res.body.refreshToken, REFRESH_SECRET) as jwt.JwtPayload;
      expect(refreshPayload.id).toBe(mockUser.id);

      // Session should be created
      expect(prismaMock.session.create).toHaveBeenCalledTimes(1);
    });

    it('should return 401 on wrong password', async () => {
      const hashedPassword = await bcrypt.hash('password123', 4);
      const mockUser = createMockUser({ password: hashedPassword });

      prismaMock.user.findUnique.mockResolvedValue(mockUser);

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@test.com', password: 'wrongpassword' });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Неверный email или пароль');
    });

    it('should return 401 on non-existent email with same message (no email disclosure)', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nonexistent@test.com', password: 'password123' });

      expect(res.status).toBe(401);
      // Same error message for both wrong email and wrong password
      expect(res.body.message).toBe('Неверный email или пароль');
    });

    it('should return 422 on empty fields (validation error)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({});

      expect(res.status).toBe(422);
      expect(res.body).toHaveProperty('errors');
    });

    it('should return 422 on invalid email format', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'not-an-email', password: 'password123' });

      expect(res.status).toBe(422);
    });
  });

  // ============================================
  // POST /api/auth/refresh
  // ============================================
  describe('POST /api/auth/refresh', () => {
    it('should return new token pair on valid refresh token', async () => {
      const mockUser = createMockUser();
      const refreshToken = generateTestRefreshToken(mockUser.id);
      const mockSession = createMockSession({
        userId: mockUser.id,
        refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      prismaMock.session.findUnique.mockResolvedValue(mockSession);
      prismaMock.session.delete.mockResolvedValue(mockSession);
      prismaMock.user.findUnique.mockResolvedValue(mockUser);
      prismaMock.session.create.mockResolvedValue(createMockSession());

      const res = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('accessToken');
      expect(res.body).toHaveProperty('refreshToken');
      expect(typeof res.body.accessToken).toBe('string');
      expect(typeof res.body.refreshToken).toBe('string');
      // Old session deleted (token rotation)
      expect(prismaMock.session.delete).toHaveBeenCalledTimes(1);
      // New session created with new refresh token
      expect(prismaMock.session.create).toHaveBeenCalledTimes(1);
    });

    it('should return 401 on invalid refresh token', async () => {
      const res = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid-jwt-token' });

      expect(res.status).toBe(401);
    });

    it('should return 401 when session not found (already used token)', async () => {
      const refreshToken = generateTestRefreshToken();
      prismaMock.session.findUnique.mockResolvedValue(null);

      const res = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken });

      expect(res.status).toBe(401);
      expect(res.body.message).toContain('Сессия не найдена');
    });

    it('should return 422 when refreshToken is missing', async () => {
      const res = await request(app)
        .post('/api/auth/refresh')
        .send({});

      expect(res.status).toBe(422);
    });
  });

  // ============================================
  // POST /api/auth/logout
  // ============================================
  describe('POST /api/auth/logout', () => {
    it('should return 200 and delete session on valid logout', async () => {
      const mockSession = createMockSession();
      prismaMock.session.findUnique.mockResolvedValue(mockSession);
      prismaMock.session.delete.mockResolvedValue(mockSession);

      const res = await request(app)
        .post('/api/auth/logout')
        .send({ refreshToken: mockSession.refreshToken });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(prismaMock.session.delete).toHaveBeenCalledTimes(1);
    });

    it('should return 200 even without refreshToken (graceful)', async () => {
      const res = await request(app)
        .post('/api/auth/logout')
        .send({});

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });
  });

  // ============================================
  // GET /api/auth/me
  // ============================================
  describe('GET /api/auth/me', () => {
    it('should return user data with valid token', async () => {
      const mockUser = createMockUser();
      const token = generateTestAccessToken(mockUser.id);

      prismaMock.user.findUnique.mockResolvedValue({
        id: mockUser.id,
        email: mockUser.email,
        name: mockUser.name,
        role: mockUser.role,
        createdAt: mockUser.createdAt,
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.email).toBe('admin@test.com');
      expect(res.body).not.toHaveProperty('password');
    });

    it('should return 401 without authorization header', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.message).toContain('Токен');
    });

    it('should return 401 with invalid token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token-string');

      expect(res.status).toBe(401);
    });

    it('should return 401 with expired token', async () => {
      // Create token that expires immediately
      const token = jwt.sign(
        { id: 'test-user-id', email: 'admin@test.com', role: 'OWNER' },
        ACCESS_SECRET,
        { expiresIn: '0s' },
      );

      // Small delay to ensure token is expired
      await new Promise((r) => setTimeout(r, 50));

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(401);
    });
  });
});
