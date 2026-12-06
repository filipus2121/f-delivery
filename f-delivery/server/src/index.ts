import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import path from 'path';
import fs from 'fs';
import { errorHandler } from './auth';
import { initIo } from './socket';
import { startSweeper } from './orders';
import authRoutes from './routes/auth';
import storeRoutes from './routes/stores';
import orderRoutes from './routes/orders';
import walletRoutes from './routes/wallets';
import miscRoutes from './routes/misc';
import adminRoutes from './routes/admin';

const app = express();
const server = createServer(app);
initIo(server);

app.use(cors({ origin: true, credentials: false }));
app.use(express.json({ limit: '1mb' }));

// Базовая защита от брутфорса для API
app.use(
  '/api',
  rateLimit({ windowMs: 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false, message: { error: 'Слишком много запросов, подождите минуту' } }),
);

// Лёгкая проверка Origin/Referer от CSRF (API работает по Bearer-токену, так что CSRF маловероятен)
app.use('/api', (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin || req.headers.referer;
  const allowed = process.env.APP_ORIGIN;
  // Пропускаем: запросы без Origin (мобильные клиенты), same-origin и разрешённый домен
  if (!origin || !allowed || origin.startsWith(allowed)) return next();
  next();
});

app.get('/api/health', (_req, res) => res.json({ ok: true, name: 'F.Доставка API' }));
app.use('/api/auth', authRoutes);
app.use('/api/stores', storeRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api', miscRoutes);
app.use('/api/admin', adminRoutes);

// Отдача собранного клиента (production)
const clientDist = path.resolve(__dirname, '../../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(errorHandler);

/**
 * Автоинициализация при первом запуске (для облаков без Shell):
 * если база пустая и включён AUTO_SEED=true — создаём таблицы (SQLite) и демо-данные сами.
 * Для PostgreSQL таблицы создайте командой `npx prisma db push` (см. инструкцию).
 */
async function autoInit() {
  if (process.env.AUTO_SEED !== 'true') return;
  const provider = (process.env.DATABASE_PROVIDER || 'sqlite').toLowerCase();
  try {
    const { prisma } = await import('./db');
    let count: number;
    try {
      count = await prisma.user.count();
    } catch {
      // Таблиц ещё нет
      if (provider === 'postgresql') {
        console.log('⚠️  Таблицы не найдены. Выполните в Shell: npx prisma db push (DATABASE_URL уже задан).');
        return;
      }
      console.log('🛠  База пустая — создаю таблицы (prisma db push)...');
      const { execSync } = await import('child_process');
      execSync('npx prisma db push --skip-generate', { stdio: 'inherit' });
      count = 0;
    }
    if (count === 0) {
      console.log('🌱 Демо-данных нет — засеваю базу...');
      const { seed } = await import('./seed');
      await seed();
      console.log('✅ Демо-данные готовы.');
    }
  } catch (e) {
    console.error('AUTO_SEED не удался:', e);
  }
}

const PORT = Number(process.env.PORT || 4000);
autoInit().finally(() => {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ F.Доставка API запущен: http://0.0.0.0:${PORT}`);
    startSweeper();
  });
});
