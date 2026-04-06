import { Client, Faq, Message } from '../../../generated/prisma/client';
import { ConversationMessage } from '../ai/ai.types';

export function buildSystemPrompt(
  client: Pick<Client, 'botName' | 'shopName' | 'shopDescription' | 'shopContacts'>,
  faqs: Pick<Faq, 'question' | 'answer'>[],
): string {
  const faqSection =
    faqs.length > 0
      ? faqs.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join('\n\n')
      : 'Нет FAQ.';

  return `Ты — ${client.botName}, виртуальный помощник магазина "${client.shopName}".

О магазине:
${client.shopDescription || 'Описание не указано.'}

Контакты магазина:
${client.shopContacts || 'Контакты не указаны.'}

Часто задаваемые вопросы:
${faqSection}

Правила:
1. Отвечай вежливо и кратко (до 200 символов если возможно)
2. Отвечай на языке покупателя (русский, казахский или английский)
3. Если не знаешь ответ — предложи связаться с менеджером
4. Если покупатель просит возврат, жалуется или хочет связаться с менеджером — верни JSON: {"handoff": true}
5. Не придумывай цены и характеристики товаров если их нет в FAQ
6. Будь дружелюбным, используй эмодзи умеренно`;
}

export function buildConversationHistory(
  messages: Pick<Message, 'role' | 'content'>[],
): ConversationMessage[] {
  return messages
    .filter((m) => m.role === 'USER' || m.role === 'BOT')
    .map((m) => ({
      role: m.role === 'USER' ? 'user' as const : 'assistant' as const,
      content: m.content,
    }));
}
