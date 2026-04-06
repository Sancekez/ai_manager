// Set test environment variables BEFORE any module imports
process.env.NODE_ENV = 'test';
process.env.PORT = '3099';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.JWT_ACCESS_SECRET = 'test-jwt-access-secret-key-minimum-32-characters-long';
process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret-key-minimum-32-characters-long';
process.env.META_APP_ID = 'test_meta_app_id';
process.env.META_APP_SECRET = 'test_meta_app_secret';
process.env.META_WEBHOOK_VERIFY_TOKEN = 'test_webhook_verify_token';
process.env.ANTHROPIC_API_KEY = 'sk-ant-test-key-placeholder';
process.env.ALLOWED_ORIGINS = 'http://localhost:5173';
process.env.ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef';

// Mock ioredis
jest.mock('ioredis', () => {
  const RedisMock = jest.fn().mockImplementation(() => ({
    on: jest.fn(),
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    quit: jest.fn().mockResolvedValue('OK'),
    disconnect: jest.fn(),
    status: 'ready',
  }));
  return { default: RedisMock, __esModule: true };
});

// Mock bullmq
jest.mock('bullmq', () => ({
  Queue: jest.fn().mockImplementation(() => ({
    add: jest.fn().mockResolvedValue({ id: 'mock-job-id' }),
    close: jest.fn().mockResolvedValue(undefined),
    getJobs: jest.fn().mockResolvedValue([]),
  })),
  Worker: jest.fn().mockImplementation(() => ({
    on: jest.fn(),
    close: jest.fn().mockResolvedValue(undefined),
  })),
}));

// Mock @anthropic-ai/sdk
jest.mock('@anthropic-ai/sdk', () => {
  return {
    default: jest.fn().mockImplementation(() => ({
      messages: {
        create: jest.fn().mockResolvedValue({
          content: [{ type: 'text', text: 'Mocked AI response' }],
          usage: { input_tokens: 100, output_tokens: 50 },
        }),
      },
    })),
    __esModule: true,
  };
});

// Mock node-cron
jest.mock('node-cron', () => ({
  schedule: jest.fn(),
}));

// Silence winston logger during tests
jest.mock('../src/shared/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));
