import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ZodError } from 'zod';
import { prisma } from './db';

export type Role = 'customer' | 'courier' | 'company' | 'admin';

export interface AuthUser {
  id: string;
  role: Role;
  name: string;
  login: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export class AppError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
const JWT_EXPIRES = process.env.JWT_EXPIRES || '7d';

export function signToken(user: AuthUser): string {
  return jwt.sign(user, JWT_SECRET, { expiresIn: JWT_EXPIRES } as jwt.SignOptions);
}

/** Проверка JWT и загрузка актуального пользователя из БД (роль никогда не берётся с клиента) */
export async function auth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new AppError(401, 'Требуется авторизация');
    let payload: AuthUser;
    try {
      payload = jwt.verify(header.slice(7), JWT_SECRET) as AuthUser;
    } catch {
      throw new AppError(401, 'Сессия истекла, войдите снова');
    }
    const user = await prisma.user.findUnique({ where: { id: payload.id } });
    if (!user || user.blocked) throw new AppError(401, 'Аккаунт заблокирован или удалён');
    req.user = { id: user.id, role: user.role as Role, name: user.name, login: user.login };
    next();
  } catch (e) {
    next(e);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new AppError(401, 'Требуется авторизация'));
    if (!roles.includes(req.user.role)) return next(new AppError(403, 'Недостаточно прав'));
    next();
  };
}

/** Обёртка для async-обработчиков */
export const h =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message });
  if (err instanceof ZodError) {
    const msg = err.errors[0]?.message || 'Некорректные данные';
    return res.status(400).json({ error: msg });
  }
  console.error(err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
}

/** Простая «санитизация» пользовательского текста: валидация zod + экранирование на выдаче (React экранирует сам) */
export function cleanText(s: string, max = 2000): string {
  return s.replace(/[<>]/g, '').trim().slice(0, max);
}
