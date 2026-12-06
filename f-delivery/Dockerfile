# F.Доставка — образ для облака (Koyeb, Fly.io, VPS с Docker)
FROM node:20-bookworm-slim
RUN apt-get update -y && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY . .

# В облаке используем PostgreSQL: сгенерировать Prisma Client под postgres
ENV DATABASE_PROVIDER=sqlite
RUN npm run install:all && npm run build

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

# Сервер при старте готов: Express раздаёт собранный SPA и API (AUTO_SEED=true создаст демо-данные)
CMD ["sh", "-c", "npm start"]
