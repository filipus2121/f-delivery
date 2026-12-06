/**
 * Переключает провайдер БД в prisma/schema.prisma по переменной окружения DATABASE_PROVIDER.
 * По умолчанию — sqlite (локальная разработка). В облаке с PostgreSQL задайте DATABASE_PROVIDER=postgresql.
 */
const fs = require('fs');
const path = require('path');

const provider = (process.env.DATABASE_PROVIDER || 'sqlite').toLowerCase();
if (!['sqlite', 'postgresql'].includes(provider)) {
  console.error(`[set-provider] Неизвестный DATABASE_PROVIDER="${provider}". Допустимо: sqlite | postgresql`);
  process.exit(1);
}
const schemaPath = path.join(__dirname, '..', 'prisma', 'schema.prisma');
const src = fs.readFileSync(schemaPath, 'utf8');
const next = src.replace(/provider\s*=\s*"(sqlite|postgresql)"/, `provider = "${provider}"`);
if (next !== src) {
  fs.writeFileSync(schemaPath, next);
  console.log(`[set-provider] Провайдер БД → ${provider}`);
} else {
  console.log(`[set-provider] Провайдер БД уже ${provider}`);
}
