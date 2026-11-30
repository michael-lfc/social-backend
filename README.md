# Social App Backend

A Facebook-style social network API built with NestJS, PostgreSQL and Prisma 7.

## Features

- Register, login, JWT access and refresh tokens, logout
- Profiles with profile picture upload (Cloudinary)
- Posts with up to 4 images, cursor-paginated feed
- Comments and one-level replies
- Reactions: LIKE, LOVE, HAHA, WOW, SAD, ANGRY
- Real-time notifications over WebSocket (Socket.IO)
- Winston logging, rate limiting, Helmet, validation, health check
- Swagger docs

## Run locally

```bash
npm install
cp .env.example .env        # then fill in the values
npx prisma migrate dev
npx prisma generate
npm run start:dev
```

- API: http://localhost:3000/api/v1
- Swagger docs: http://localhost:3000/api/docs
- Health check: http://localhost:3000/api/v1/health

## Run with Docker

Set `POSTGRES_PASSWORD` and the other values in `.env`, then:

```bash
docker compose up --build
```

## WebSocket notifications

Connect to `http://localhost:3000/notifications` with the access token in the
handshake `auth` object, then listen for the `notification` event:

```js
const socket = io('http://localhost:3000/notifications', { auth: { token } });
socket.on('notification', (n) => console.log(n));
```

Quick test: `TOKEN="..." node scripts/socket-test.js`

## Tests

```bash
npm run test:e2e
```