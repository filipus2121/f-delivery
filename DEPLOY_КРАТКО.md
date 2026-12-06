# ⚡ Коротко: как выложить F.Доставка в интернет

## Про InfinityFree
Не подойдёт. Это хостинг только для PHP-сайтов, а наш бэкенд — Node.js (Express + WebSocket). Node.js там запускать нельзя. Ниже — рабочие варианты.

---

## Вариант 1 — бесплатно: Render.com (рекомендую)

1. Залей папку проекта на **GitHub** (создай аккаунт → New repository → «uploading an existing file» → перетащи файлы → Commit).
2. Зайди на **render.com** → Sign up with GitHub.
3. **New +** → **Web Service** → выбери репозиторий.
4. Настройки:
   - Build Command: `npm run install:all && npm run build`
   - Start Command: `npm start`
   - Instance Type: **Free**
5. Добавь переменные (Environment Variables):

   | Ключ | Значение |
   |------|----------|
   | `JWT_SECRET` | любая длинная строка |
   | `ADMIN_LOGIN` | `admin` |
   | `ADMIN_PASSWORD` | твой пароль |
   | `DATABASE_PROVIDER` | `sqlite` |
   | `DATABASE_URL` | `file:./prod.db` |
   | `AUTO_SEED` | `true` |
   | `NODE_VERSION` | `20` |

6. **Create Web Service** → ждёшь 5–10 мин → ссылка `https://xxx.onrender.com` готова. Вход: `admin` + твой пароль.

⚠️ Бесплатный тариф: сервер засыпает через 15 мин без запросов (первое открытие — до минуты), база может обнулиться при пересборке — тогда демо-данные создадутся сами.

---

## Вариант 2 — бесплатно, с твоего компьютера (для теста с телефоном)

1. Установи **Node.js LTS** с nodejs.org.
2. В папке проекта в терминале:
   ```
   npm run install:all
   copy server\.env.example server\.env     (Mac: cp server/.env.example server/.env)
   ```
   В `server/.env` поменяй `JWT_SECRET` и `ADMIN_PASSWORD`.
3. `npm run db:setup` → `npm run dev`
4. Для телефона открой второе окно терминала и выполни:
   ```
   npx localtunnel --port 5173
   ```
   Полученную ссылку `https://xxx.loca.lt` открой на телефоне. Если просит пароль — введи IP компьютера (`ipconfig` → адрес 192.168.x.x).
5. На телефоне: меню браузера → «Добавить на главный экран» — станет приложением.

⚠️ Компьютер должен быть включён, пока пользуешься.

---

## Вариант 3 — серьёзно: VPS (~300–500 ₽/мес)

Ubuntu 22.04 + одна команда установки + `pm2` для автозапуска + nginx/certbot для домена и HTTPS. Все подробные шаги с командами — в файле **КАК_ЗАПУСТИТЬ_В_ИНТЕРНЕТЕ.md**, раздел «Вариант 3». Там же как подключить домен.

Кратко:
```
apt update && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && apt install -y nodejs git nginx && npm i -g pm2
# залить проект, затем:
npm run install:all && cp server/.env.example server/.env   # поменять JWT_SECRET и ADMIN_PASSWORD
npm run build && cd server && npx prisma migrate deploy && npm run seed && cd ..
pm2 start "npm start" --name f-delivery && pm2 save && pm2 startup
```

---

## Мини-шпаргалка

| Вопрос | Ответ |
|---|---|
| InfinityFree? | ❌ нужен Node.js |
| Бесплатно и с ссылкой? | ✅ Render.com |
| Показать с телефона сейчас? | ✅ локально + localtunnel |
| Чтобы данные не терялись? | VPS (+ домен) |
| Логин админа | `admin` / твой `ADMIN_PASSWORD` |
| Демо-пользователи | ivan / petya / burger / masha / olga / nexus (пароли в README) |
| PWAиконка | меню браузера → «Добавить на главный экран» |
