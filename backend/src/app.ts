import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { errorHandler } from './shared/errors/errorHandler';
import { logger } from './shared/logger';

import { authRoutes } from './modules/auth/auth.routes';
import { clientsRoutes } from './modules/clients/clients.routes';
import { faqRoutes } from './modules/faq/faq.routes';
import { webhookRoutes } from './modules/webhook/webhook.routes';
import { messagesRoutes } from './modules/messages/messages.routes';
import { statsRoutes } from './modules/stats/stats.routes';

const app = express();

// Security
app.use(helmet());

// CORS
const allowedOrigins = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim());
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

// Webhook route needs raw body for HMAC verification — must come BEFORE express.json
app.use(
  '/api/webhook',
  express.json({
    limit: '1mb',
    verify: (req: express.Request, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

// JSON body parser for all other routes
app.use(express.json({ limit: '1mb' }));

// Rate limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { status: 'error', message: 'Слишком много запросов. Попробуйте позже.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  message: { status: 'error', message: 'Слишком много запросов. Попробуйте позже.' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/auth', authLimiter);
app.use('/api', generalLimiter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/clients', clientsRoutes);
app.use('/api/clients', faqRoutes);
app.use('/api/webhook', webhookRoutes);
app.use('/api/clients', messagesRoutes);
app.use('/api/clients', statsRoutes);

// 404
app.use((_req, res) => {
  res.status(404).json({ status: 'error', message: 'Маршрут не найден' });
});

// Error handler
app.use(errorHandler);

export { app };
