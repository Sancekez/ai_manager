import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { AppError } from '../../shared/errors/AppError';
import { logger } from '../../shared/logger';
import { LoginInput, RefreshInput } from './auth.validation';

const ACCESS_TOKEN_EXPIRES = '15m';
const REFRESH_TOKEN_EXPIRES = '7d';
const REFRESH_TOKEN_DAYS = 7;

interface TokenPayload {
  id: string;
  email: string;
  role: string;
}

function generateAccessToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRES });
}

function generateRefreshToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRES });
}

export async function login(input: LoginInput, userAgent?: string, ip?: string) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    throw new AppError('Неверный email или пароль', 401);
  }

  const isValid = await bcrypt.compare(input.password, user.password);
  if (!isValid) {
    throw new AppError('Неверный email или пароль', 401);
  }

  const payload: TokenPayload = { id: user.id, email: user.email, role: user.role };
  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(payload);

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_DAYS);

  await prisma.session.create({
    data: {
      userId: user.id,
      refreshToken,
      userAgent: userAgent || null,
      ip: ip || null,
      expiresAt,
    },
  });

  logger.info(`User logged in: ${user.email}`);

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
  };
}

export async function refresh(input: RefreshInput) {
  let decoded: TokenPayload;
  try {
    decoded = jwt.verify(input.refreshToken, env.JWT_REFRESH_SECRET) as TokenPayload;
  } catch {
    throw new AppError('Невалидный или истёкший refresh token', 401);
  }

  const session = await prisma.session.findUnique({
    where: { refreshToken: input.refreshToken },
  });
  if (!session) {
    throw new AppError('Сессия не найдена или токен уже использован', 401);
  }

  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } });
    throw new AppError('Refresh token истёк', 401);
  }

  // Token rotation: delete old session
  await prisma.session.delete({ where: { id: session.id } });

  const user = await prisma.user.findUnique({ where: { id: decoded.id } });
  if (!user) {
    throw new AppError('Пользователь не найден', 401);
  }

  const payload: TokenPayload = { id: user.id, email: user.email, role: user.role };
  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(payload);

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_DAYS);

  await prisma.session.create({
    data: {
      userId: user.id,
      refreshToken,
      userAgent: session.userAgent,
      ip: session.ip,
      expiresAt,
    },
  });

  logger.info(`Token refreshed for user: ${user.email}`);

  return { accessToken, refreshToken };
}

export async function logout(refreshToken: string) {
  const session = await prisma.session.findUnique({ where: { refreshToken } });
  if (session) {
    await prisma.session.delete({ where: { id: session.id } });
    logger.info(`User logged out, session deleted: ${session.id}`);
  }
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, role: true, createdAt: true },
  });
  if (!user) {
    throw new AppError('Пользователь не найден', 404);
  }
  return user;
}
