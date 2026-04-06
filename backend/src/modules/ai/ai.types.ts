export interface AIResponse {
  content: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}
