export interface User {
  id: string;
  email: string;
  name: string | null;
  role: 'ADMIN' | 'OWNER';
}

export interface Client {
  id: string;
  igAccountId: string;
  igUsername: string;
  shopName: string;
  shopDescription: string | null;
  shopContacts: string | null;
  botEnabled: boolean;
  botName: string;
  offHoursOnly: boolean;
  workdayStart: number;
  workdayEnd: number;
  plan: 'TRIAL' | 'STARTER' | 'PRO';
  createdAt: string;
  updatedAt: string;
  todayMessages?: number;
}

export interface Faq {
  id: string;
  clientId: string;
  question: string;
  answer: string;
  priority: number;
  isActive: boolean;
}

export interface Conversation {
  id: string;
  clientId: string;
  igUserId: string;
  status: 'OPEN' | 'RESOLVED' | 'HANDED_OFF';
  handedOff: boolean;
  createdAt: string;
  updatedAt: string;
  messages?: Message[];
  _count?: { messages: number };
  lastMessage?: Message;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'USER' | 'BOT' | 'HUMAN';
  content: string;
  isOffHours: boolean;
  aiModel: string | null;
  aiTokensUsed: number | null;
  aiLatencyMs: number | null;
  createdAt: string;
}

export interface DailyStats {
  id: string;
  clientId: string;
  date: string;
  totalMessages: number;
  botMessages: number;
  humanMessages: number;
  offHoursMessages: number;
  offHoursBotReplies: number;
  handoffCount: number;
  newConversations: number;
  avgResponseMs: number;
  totalTokensUsed: number;
}

export interface StatsResponse {
  summary: {
    totalMessages: number;
    botAnswered: number;
    humanAnswered: number;
    offHoursMessages: number;
    offHoursAnswered: number;
    handoffCount: number;
    newConversations: number;
    avgResponseMs: number;
    botRate: number;
    offHoursRate: number;
  };
  hourlyDistribution: Array<{ hour: number; bot: number; human: number }>;
  dailyTrend: Array<{
    date: string;
    totalMessages: number;
    botAnswered: number;
    newConversations: number;
  }>;
  topMetrics: {
    bestDay: { date: string; messages: number };
    worstDay: { date: string; messages: number };
    peakHour: number;
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface ConversationFilters {
  status?: 'OPEN' | 'RESOLVED' | 'HANDED_OFF';
  hours?: 'off_hours' | 'all';
  page?: number;
  limit?: number;
}
