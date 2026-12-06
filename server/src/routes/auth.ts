import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../db';
import { AppError, auth, h, signToken } from '../auth';
import { parseCard } from '../orders';

const r = Router();

const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Слишком много попыток входа. Попробуйте через 10 минут.' },
});

r.post(
  '/login',
  loginLimiter,
  h(async (req, res) => {
    const body = z
      .object({ login: z.string().min(1, 'Введите логин').max(64), password: z.string().min(1, 'Введите пароль').max(128) })
      .parse(req.body);
    const user = await prisma.user.findUnique({ where: { login: body.login.toLowerCase().trim() } });
    if (!user) throw new AppError(401, 'Неверный логин или пароль');
    if (user.blocked) throw new AppError(403, 'Аккаунт заблокирован. Обратитесь к администратору.');
    const ok = await bcrypt.compare(body.password, user.passwordHash);
    if (!ok) throw new AppError(401, 'Неверный логин или пароль');
    const token = signToken({ id: user.id, role: user.role as never, name: user.name, login: user.login });
    res.json({ token, user: publicUser(user) });
  }),
);

export function publicUser(u: {
  id: string; login: string; role: string; name: string; phone: string | null;
  discord: string | null; blocked: boolean; cardDetails: string | null; createdAt: Date;
}) {
  return {
    id: u.id, login: u.login, role: u.role, name: u.name, phone: u.phone,
    discord: u.discord, blocked: u.blocked, cardDetails: parseCard(u.cardDetails), createdAt: u.createdAt,
  };
}

r.get(
  '/me',
  auth,
  h(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw new AppError(404, 'Пользователь не найден');
    res.json(publicUser(user));
  }),
);

r.patch(
  '/me',
  auth,
  h(async (req, res) => {
    const body = z
      .object({
        name: z.string().min(1).max(80).optional(),
        phone: z.string().max(30).optional(),
        discord: z.string().max(50).optional(),
        cardDetails: z.record(z.string().max(120)).optional(),
        password: z.string().min(8, 'Пароль минимум 8 символов').max(128).optional(),
        currentPassword: z.string().max(128).optional(),
      })
      .parse(req.body);

    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw new AppError(404, 'Пользователь не найден');

    const data: Record<string, unknown> = {};
    if (body.name) data.name = body.name.trim();
    if (body.phone !== undefined) data.phone = body.phone.trim();
    if (body.discord !== undefined) data.discord = body.discord.trim();
    if (body.cardDetails) {
      if (user.role !== 'courier') throw new AppError(403, 'Реквизиты карты может указывать только курьер');
      const clean: Record<string, string> = {};
      for (const cur of ['BYN', 'USD', 'RUB']) clean[cur] = (body.cardDetails[cur] || '').replace(/[<>]/g, '').trim().slice(0, 120);
      data.cardDetails = JSON.stringify(clean);
    }
    if (body.password) {
      if (!body.currentPassword) throw new AppError(400, 'Укажите текущий пароль');
      const ok = await bcrypt.compare(body.currentPassword, user.passwordHash);
      if (!ok) throw new AppError(400, 'Текущий пароль неверен');
      data.passwordHash = await bcrypt.hash(body.password, 10);
    }
    const updated = await prisma.user.update({ where: { id: user.id }, data });
    res.json(publicUser(updated));
  }),
);

export default r;
