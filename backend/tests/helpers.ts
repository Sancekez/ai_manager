import jwt from 'jsonwebtoken';

const ACCESS_SECRET = 'test-jwt-access-secret-key-minimum-32-characters-long';
const REFRESH_SECRET = 'test-jwt-refresh-secret-key-minimum-32-characters-long';

export function generateTestAccessToken(
  userId: string = 'test-user-id',
  role: string = 'OWNER',
): string {
  return jwt.sign(
    { id: userId, email: 'admin@test.com', role },
    ACCESS_SECRET,
    { expiresIn: '15m' },
  );
}

export function generateTestRefreshToken(
  userId: string = 'test-user-id',
  role: string = 'OWNER',
): string {
  return jwt.sign(
    { id: userId, email: 'admin@test.com', role },
    REFRESH_SECRET,
    { expiresIn: '7d' },
  );
}

export function generateExpiredAccessToken(userId: string = 'test-user-id'): string {
  return jwt.sign(
    { id: userId, email: 'admin@test.com', role: 'OWNER' },
    ACCESS_SECRET,
    { expiresIn: '0s' },
  );
}

export function createMockUser(overrides: Partial<MockUser> = {}): MockUser {
  return {
    id: 'test-user-id',
    email: 'admin@test.com',
    password: '$2b$10$mockhashedpassword',
    name: 'Test Admin',
    role: 'OWNER',
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:00:00Z'),
    ...overrides,
  };
}

export function createMockClient(overrides: Partial<MockClient> = {}): MockClient {
  return {
    id: 'test-client-id',
    userId: 'test-user-id',
    igAccountId: 'mock_ig_account_1',
    igUsername: 'test_shop',
    igAccessToken: 'encrypted_token_data',
    shopName: 'Test Shop',
    shopDescription: 'Test shop description',
    shopContacts: '+7 777 123 4567',
    botEnabled: true,
    botName: 'Ассистент',
    offHoursOnly: false,
    workdayStart: 9,
    workdayEnd: 21,
    plan: 'STARTER',
    monthlyMessageCount: 0,
    monthlyResetAt: new Date('2025-01-01T00:00:00Z'),
    deletedAt: null,
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:00:00Z'),
    ...overrides,
  };
}

export function createMockConversation(overrides: Partial<MockConversation> = {}): MockConversation {
  return {
    id: 'test-conversation-id',
    clientId: 'test-client-id',
    igUserId: 'ig_user_123',
    status: 'OPEN',
    handedOff: false,
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:00:00Z'),
    ...overrides,
  };
}

export function createMockMessage(overrides: Partial<MockMessage> = {}): MockMessage {
  return {
    id: 'test-message-id',
    conversationId: 'test-conversation-id',
    role: 'USER',
    content: 'Hello',
    igMessageId: 'ig_mid_123',
    isOffHours: false,
    aiModel: null,
    aiTokensUsed: null,
    aiLatencyMs: null,
    createdAt: new Date('2025-01-01T00:00:00Z'),
    ...overrides,
  };
}

export function createMockFaq(overrides: Partial<MockFaq> = {}): MockFaq {
  return {
    id: 'test-faq-id',
    clientId: 'test-client-id',
    question: 'Сколько стоит доставка?',
    answer: 'Доставка по Алматы — 500 тенге.',
    priority: 0,
    isActive: true,
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:00:00Z'),
    ...overrides,
  };
}

export function createMockSession(overrides: Partial<MockSession> = {}): MockSession {
  return {
    id: 'test-session-id',
    userId: 'test-user-id',
    refreshToken: 'some-refresh-token',
    userAgent: 'jest-test',
    ip: '127.0.0.1',
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    createdAt: new Date('2025-01-01T00:00:00Z'),
    ...overrides,
  };
}

export function createMockDailyStats(overrides: Partial<MockDailyStats> = {}): MockDailyStats {
  return {
    id: 'test-stats-id',
    clientId: 'test-client-id',
    date: new Date('2025-01-15T00:00:00Z'),
    totalMessages: 50,
    botMessages: 40,
    humanMessages: 10,
    offHoursMessages: 30,
    offHoursBotReplies: 25,
    handoffCount: 3,
    newConversations: 5,
    avgResponseMs: 1200,
    totalTokensUsed: 5000,
    createdAt: new Date('2025-01-15T00:00:00Z'),
    updatedAt: new Date('2025-01-15T00:00:00Z'),
    ...overrides,
  };
}

// Type definitions
export interface MockUser {
  id: string;
  email: string;
  password: string;
  name: string | null;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockClient {
  id: string;
  userId: string;
  igAccountId: string;
  igUsername: string;
  igAccessToken: string;
  shopName: string;
  shopDescription: string | null;
  shopContacts: string | null;
  botEnabled: boolean;
  botName: string;
  offHoursOnly: boolean;
  workdayStart: number;
  workdayEnd: number;
  plan: string;
  monthlyMessageCount: number;
  monthlyResetAt: Date;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockConversation {
  id: string;
  clientId: string;
  igUserId: string;
  status: string;
  handedOff: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockMessage {
  id: string;
  conversationId: string;
  role: string;
  content: string;
  igMessageId: string | null;
  isOffHours: boolean;
  aiModel: string | null;
  aiTokensUsed: number | null;
  aiLatencyMs: number | null;
  createdAt: Date;
}

export interface MockFaq {
  id: string;
  clientId: string;
  question: string;
  answer: string;
  priority: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockSession {
  id: string;
  userId: string;
  refreshToken: string;
  userAgent: string | null;
  ip: string | null;
  expiresAt: Date;
  createdAt: Date;
}

export interface MockDailyStats {
  id: string;
  clientId: string;
  date: Date;
  totalMessages: number;
  botMessages: number;
  humanMessages: number;
  offHoursMessages: number;
  offHoursBotReplies: number;
  handoffCount: number;
  newConversations: number;
  avgResponseMs: number;
  totalTokensUsed: number;
  createdAt: Date;
  updatedAt: Date;
}
