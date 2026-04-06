import { Role } from '../../generated/prisma/client';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: Role;
      };
      rawBody?: Buffer;
    }
  }
}

export {};
