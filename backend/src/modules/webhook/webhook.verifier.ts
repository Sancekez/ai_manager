import crypto from 'crypto';
import { env } from '../../config/env';

export function verifyWebhookSignature(rawBody: Buffer, signature: string): boolean {
  if (!signature || !signature.startsWith('sha256=')) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac('sha256', env.META_APP_SECRET)
    .update(rawBody)
    .digest('hex');

  const providedSignature = signature.substring(7); // Remove "sha256=" prefix

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expectedSignature, 'hex'),
      Buffer.from(providedSignature, 'hex'),
    );
  } catch {
    return false;
  }
}
