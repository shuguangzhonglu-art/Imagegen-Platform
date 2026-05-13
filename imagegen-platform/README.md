# Imagegen Platform

极简 TOC AI 图片生成网站，包含用户登录、积分余额、卡密兑换、图片生成、作品库和管理后台。

## Local Development

```bash
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

Open:

```text
http://localhost:3000
```

## Required Environment

Copy `.env.example` to `.env` for local development, or copy `deploy/production.env.example` to `.env` on the server.

Important variables:

```env
DATABASE_URL="file:/opt/imagegen-platform/data/prod.db"
ADMIN_EMAIL="admin@example.com"
ADMIN_PASSWORD="replace-with-a-strong-password"
OPENAI_API_KEY="replace-with-your-sub2api-key"
OPENAI_BASE_URL="https://hemasir.online/v1"
OPENAI_IMAGE_MODEL="gpt-5.4"
OPENAI_WIRE_API="responses"
```

## Admin

Admin entry:

```text
/admin
```

Current admin features:

- User list, enable/disable users, manual credit adjustment
- Redeem code batch generation and unused-code disable
- Generation task list
- Credit transaction list
- Basic platform settings

## Production Deployment

Quick start with Docker Compose:

```bash
cp deploy/production.env.example .env
mkdir -p data public/generated
docker compose up -d --build
```

Open after startup:

```text
http://YOUR_SERVER_IP:3000
```

Common operations:

```bash
docker compose logs -f
docker compose ps
docker compose restart
docker compose down
```

Notes:

- The container runs `prisma db push` and `npm run db:seed` automatically on startup.
- Persistent data is stored in `./data` and generated images are stored in `./public/generated`.
- Before first deployment, you must set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `OPENAI_API_KEY` in `.env`.

Windows Docker deployment guide:

```text
deploy/windows-docker.md
```

Idle PC / Ubuntu deployment guide:

```text
deploy/idle-pc-ubuntu.md
```

Docker Compose:

```text
docker-compose.yml
```

PM2 config:

```text
ecosystem.config.cjs
```

Nginx example:

```text
deploy/nginx.conf.example
```

## Build Check

```bash
npm run build
```
