import { app } from './app';
import { env } from './config/env';
import { logger } from './shared/logger';
import { initCronJobs } from './jobs/stats.job';
import { initCleanupJob } from './jobs/cleanup.job';
import { startBotProcessor } from './modules/bot/bot.processor';

const PORT = env.PORT;

app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT} (${env.NODE_ENV})`);

  // Start BullMQ worker
  startBotProcessor();
  logger.info('BullMQ bot processor started');

  // Start cron jobs
  initCronJobs();
  initCleanupJob();
  logger.info('Cron jobs initialized');
});
