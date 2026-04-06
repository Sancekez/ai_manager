import Anthropic from '@anthropic-ai/sdk';
import { env } from '../../config/env';
import { logger } from '../../shared/logger';
import { AIResponse, ConversationMessage } from './ai.types';

const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });

const MODEL = 'claude-haiku-4-5-20251001';
const MAX_TOKENS = 500;
const TEMPERATURE = 0.7;
const MAX_RETRIES = 2;
const BACKOFF_BASE_MS = 500;

export async function generateResponse(
  systemPrompt: string,
  history: ConversationMessage[],
  userMessage: string,
): Promise<AIResponse> {
  const messages: ConversationMessage[] = [
    ...history,
    { role: 'user', content: userMessage },
  ];

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (attempt > 0) {
      const delay = BACKOFF_BASE_MS * Math.pow(3, attempt - 1);
      logger.warn(`AI retry attempt ${attempt}/${MAX_RETRIES}, waiting ${delay}ms`);
      await sleep(delay);
    }

    try {
      const startTime = Date.now();

      const response = await client.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        temperature: TEMPERATURE,
        system: systemPrompt,
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });

      const latencyMs = Date.now() - startTime;

      const textBlock = response.content.find((block) => block.type === 'text');
      const content = textBlock ? textBlock.text : '';

      const result: AIResponse = {
        content,
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        latencyMs,
      };

      logger.info(
        `AI response generated: ${result.inputTokens} in / ${result.outputTokens} out, ${latencyMs}ms`,
      );

      return result;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      logger.error(`AI API error (attempt ${attempt + 1}): ${lastError.message}`);
    }
  }

  throw lastError || new Error('AI response generation failed');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
