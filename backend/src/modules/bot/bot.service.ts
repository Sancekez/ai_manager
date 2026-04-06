import axios from 'axios';
import { AppError } from '../../shared/errors/AppError';
import { logger } from '../../shared/logger';
import { decryptToken } from '../../shared/encryption';

const GRAPH_API_URL = 'https://graph.facebook.com/v19.0/me/messages';
const MAX_MESSAGE_LENGTH = 1000;

export async function sendInstagramMessage(
  encryptedAccessToken: string,
  recipientId: string,
  text: string,
): Promise<void> {
  let accessToken: string;
  try {
    accessToken = decryptToken(encryptedAccessToken);
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    logger.error(`Failed to decrypt access token: ${error.message}`);
    throw new AppError('Ошибка расшифровки токена Instagram', 500);
  }

  // Truncate response if too long
  const truncatedText =
    text.length > MAX_MESSAGE_LENGTH
      ? text.substring(0, MAX_MESSAGE_LENGTH - 3) + '...'
      : text;

  try {
    await axios.post(
      GRAPH_API_URL,
      {
        recipient: { id: recipientId },
        message: { text: truncatedText },
        messaging_type: 'RESPONSE',
      },
      {
        params: { access_token: accessToken },
        timeout: 10000,
      },
    );
    logger.info(`Instagram message sent to ${recipientId}`);
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status;
      const errorData = err.response?.data as Record<string, unknown> | undefined;

      // Token expired (OAuthException error code 190)
      const metaError = errorData?.error as Record<string, unknown> | undefined;
      if (metaError && metaError.code === 190) {
        logger.error(`Instagram token expired for recipient ${recipientId}`);
        throw new AppError('Токен Instagram истёк', 401);
      }

      logger.error(
        `Meta API error: ${status} — ${JSON.stringify(errorData)}`,
      );
      throw new AppError(`Ошибка Meta API: ${status}`, 502);
    }
    throw err;
  }
}
