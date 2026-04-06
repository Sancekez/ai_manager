import cron from 'node-cron';
import { prisma } from '../config/database';
import { logger } from '../shared/logger';

async function cleanupExpiredSessions(): Promise<void> {
  logger.info('Running session cleanup job');

  try {
    const result = await prisma.session.deleteMany({
      where: {
        expiresAt: { lt: new Date() },
      },
    });

    logger.info(`Session cleanup completed: ${result.count} expired sessions deleted`);
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    logger.error(`Session cleanup failed: ${error.message}`);
  }
}

export function initCleanupJob(): void {
  // Every night at 3:00 AM Almaty time (UTC+5) = 22:00 UTC
  cron.schedule('0 22 * * *', () => {
    cleanupExpiredSessions().catch((err: Error) => {
      logger.error(`Cleanup cron error: ${err.message}`);
    });
  });

  logger.info('Cleanup cron job initialized (daily at 03:00 Almaty)');
}
