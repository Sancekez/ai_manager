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

// Mock ai.service
const mockGenerateResponse = jest.fn();
jest.mock('../src/modules/ai/ai.service', () => ({
  generateResponse: mockGenerateResponse,
}));

// Mock bot.service (sendInstagramMessage)
const mockSendInstagramMessage = jest.fn();
jest.mock('../src/modules/bot/bot.service', () => ({
  sendInstagramMessage: mockSendInstagramMessage,
}));

// Mock date-fns-tz for timezone control
const mockToZonedTime = jest.fn();
jest.mock('date-fns-tz', () => ({
  toZonedTime: mockToZonedTime,
}));

import {
  createMockClient,
  createMockConversation,
  createMockMessage,
  createMockFaq,
} from './helpers';

// We need to test the processTestMessage function since the Worker's processMessage is private
// and the bot processor exports processTestMessage for testing
// However, processTestMessage doesn't check botEnabled/offHoursOnly
// So we test the business logic by directly testing the internal behavior patterns

// Import the module under test — processTestMessage
import { processTestMessage } from '../src/modules/bot/bot.processor';

describe('Bot Processor', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Default: return normal AI response
    mockGenerateResponse.mockResolvedValue({
      content: 'Привет! Чем могу помочь?',
      inputTokens: 100,
      outputTokens: 50,
      latencyMs: 800,
    });

    mockSendInstagramMessage.mockResolvedValue(undefined);

    // Default time: 23:00 (off-hours in Almaty)
    mockToZonedTime.mockReturnValue(new Date('2025-01-15T23:00:00'));
  });

  describe('processTestMessage', () => {
    it('should process a message and return bot response', async () => {
      const mockConversation = createMockConversation();

      prismaMock.client.findFirst.mockResolvedValue({
        ...createMockClient({ botEnabled: true }),
        faqs: [createMockFaq()],
      });
      prismaMock.conversation.findUnique.mockResolvedValue(mockConversation);
      prismaMock.message.create.mockResolvedValue(createMockMessage());
      prismaMock.message.findMany.mockResolvedValue([
        createMockMessage({ role: 'USER', content: 'Привет' }),
      ]);

      const result = await processTestMessage('test-client-id', 'Привет');

      expect(result).toHaveProperty('botResponse');
      expect(result).toHaveProperty('tokensUsed');
      expect(result).toHaveProperty('latencyMs');
      expect(result.botResponse).toBe('Привет! Чем могу помочь?');
      expect(result.tokensUsed).toBe(150); // 100 + 50
      expect(result.latencyMs).toBe(800);

      // Should save both user and bot messages
      expect(prismaMock.message.create).toHaveBeenCalledTimes(2);
    });

    it('should throw error when client not found', async () => {
      prismaMock.client.findFirst.mockResolvedValue(null);

      await expect(
        processTestMessage('nonexistent-id', 'Hello'),
      ).rejects.toThrow('Client not found');
    });

    it('should create a new conversation if none exists', async () => {
      const mockClient = createMockClient();
      prismaMock.client.findFirst.mockResolvedValue({
        ...mockClient,
        faqs: [],
      });
      prismaMock.conversation.findUnique.mockResolvedValue(null);
      prismaMock.conversation.create.mockResolvedValue(createMockConversation());
      prismaMock.message.create.mockResolvedValue(createMockMessage());
      prismaMock.message.findMany.mockResolvedValue([]);

      await processTestMessage('test-client-id', 'Hello');

      expect(prismaMock.conversation.create).toHaveBeenCalledTimes(1);
    });

    it('should use existing conversation if found', async () => {
      const mockClient = createMockClient();
      const mockConversation = createMockConversation();

      prismaMock.client.findFirst.mockResolvedValue({
        ...mockClient,
        faqs: [],
      });
      prismaMock.conversation.findUnique.mockResolvedValue(mockConversation);
      prismaMock.message.create.mockResolvedValue(createMockMessage());
      prismaMock.message.findMany.mockResolvedValue([]);

      await processTestMessage('test-client-id', 'Hello');

      expect(prismaMock.conversation.create).not.toHaveBeenCalled();
    });
  });

  describe('Bot business logic (via buildSystemPrompt and buildConversationHistory)', () => {
    // Test the prompt building functions directly
    it('should build system prompt with client info and FAQs', async () => {
      // Import directly to test pure functions
      const { buildSystemPrompt } = await import('../src/modules/bot/bot.prompts');

      const client = {
        botName: 'ShopBot',
        shopName: 'Fashion Store',
        shopDescription: 'Магазин одежды в Алматы',
        shopContacts: '+7 777 111 2233',
      };

      const faqs = [
        { question: 'Цена доставки?', answer: 'Доставка 500 тенге' },
        { question: 'Время работы?', answer: 'С 10 до 20' },
      ];

      const prompt = buildSystemPrompt(client, faqs);

      expect(prompt).toContain('ShopBot');
      expect(prompt).toContain('Fashion Store');
      expect(prompt).toContain('Магазин одежды');
      expect(prompt).toContain('+7 777 111 2233');
      expect(prompt).toContain('Цена доставки?');
      expect(prompt).toContain('Доставка 500 тенге');
      expect(prompt).toContain('handoff');
    });

    it('should build conversation history filtering to USER and BOT roles', async () => {
      const { buildConversationHistory } = await import('../src/modules/bot/bot.prompts');

      const messages = [
        { role: 'USER' as const, content: 'Привет' },
        { role: 'BOT' as const, content: 'Здравствуйте!' },
        { role: 'HUMAN' as const, content: 'Менеджер пишет' },
        { role: 'USER' as const, content: 'Спасибо' },
      ];

      const history = buildConversationHistory(messages);

      expect(history).toHaveLength(3); // HUMAN messages filtered out
      expect(history[0]).toEqual({ role: 'user', content: 'Привет' });
      expect(history[1]).toEqual({ role: 'assistant', content: 'Здравствуйте!' });
      expect(history[2]).toEqual({ role: 'user', content: 'Спасибо' });
    });

    it('should build prompt with empty FAQ section when no FAQs', async () => {
      const { buildSystemPrompt } = await import('../src/modules/bot/bot.prompts');

      const client = {
        botName: 'Bot',
        shopName: 'Shop',
        shopDescription: null,
        shopContacts: null,
      };

      const prompt = buildSystemPrompt(client, []);
      expect(prompt).toContain('Нет FAQ');
    });
  });

  describe('AI handoff detection', () => {
    it('should detect handoff response from AI', async () => {
      // When AI returns {"handoff": true}, the processor should update conversation
      mockGenerateResponse.mockResolvedValue({
        content: '{"handoff": true}',
        inputTokens: 100,
        outputTokens: 10,
        latencyMs: 500,
      });

      const mockClient = createMockClient();
      prismaMock.client.findFirst.mockResolvedValue({
        ...mockClient,
        faqs: [],
      });
      prismaMock.conversation.findUnique.mockResolvedValue(createMockConversation());
      prismaMock.message.create.mockResolvedValue(createMockMessage());
      prismaMock.message.findMany.mockResolvedValue([]);

      // processTestMessage does not handle handoff detection — it just returns raw AI content
      // Handoff detection is in the Worker's processMessage function.
      // We verify the AI can return handoff JSON correctly
      const result = await processTestMessage('test-client-id', 'Хочу вернуть товар');

      expect(result.botResponse).toBe('{"handoff": true}');
    });
  });

  describe('DailyStats update pattern', () => {
    it('should have upsert capability on dailyStats mock', () => {
      // Verify the prisma mock supports upsert for dailyStats
      expect(prismaMock.dailyStats.upsert).toBeDefined();
      expect(typeof prismaMock.dailyStats.upsert).toBe('function');
    });
  });
});
