# Social App Backend

A Facebook-style social network API. Users can register, post text and photos, react with six emojis, comment and reply, and receive live notifications over WebSocket.

Built with **NestJS**, **PostgreSQL** and **Prisma 7**.

## Features

- **Authentication:** register, login, logout, JWT access tokens (15 minutes) and refresh tokens (7 days)
- **Profiles:** edit name and bio, upload, change or remove a profile picture (Cloudinary)
- **Posts:** text and up to 4 images per post, edit the text, delete (images are removed from Cloudinary too)
- **Feed:** newest first, cursor-based pagination
- **Comments:** one level of replies, edit and delete (a post's author can delete any comment on their post)
- **Reactions:** LIKE, LOVE, HAHA, WOW, SAD, ANGRY, one per user per post, change or remove anytime
- **Live notifications:** reactions, comments and replies, pushed over Socket.IO, with unread count and mark-as-read
- **Production basics:** rate limiting, Winston logging, Helmet, input validation, health checks, Swagger docs

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | NestJS (TypeScript) |
| Database | PostgreSQL with Prisma 7 (`@prisma/adapter-pg`) |
| Auth | Passport JWT, bcrypt |
| File storage | Cloudinary |
| Real-time | Socket.IO (`@nestjs/websockets`) |
| Logging | Winston (console and daily rotating files) |
| Rate limiting | `@nestjs/throttler` |
| Validation | `class-validator`, `class-transformer` |
| Docs and health | Swagger (`@nestjs/swagger`), Terminus |

## Getting started

### Prerequisites

- Node.js 22 or newer
- PostgreSQL (local, or a hosted one such as Neon)
- A free [Cloudinary](https://cloudinary.com) account

### Setup

```bash
git clone https://github.com/michael-lfc/social-backend.git
cd social-backend
npm install
cp .env.example .env
```

Fill in `.env` (see the table below). Generate each JWT secret with:

```bash
openssl rand -hex 48
```

Create an empty database (for example `social_db`), then:

```bash
npx prisma migrate dev
npx prisma generate
npm run start:dev
```

The API runs at `http://localhost:3000/api/v1` and the Swagger docs at `http://localhost:3000/api/docs`.

> Prisma 7 does not generate the client automatically after a migration, so run `npx prisma generate` after every `migrate dev`.

## Environment variables

| Variable | Description |
| --- | --- |
| `NODE_ENV` | `development` or `production` |
| `PORT` | Server port (default `3000`). Hosting platforms set this for you |
| `FRONTEND_URL` | Frontend address allowed by CORS and the WebSocket. Separate several with commas |
| `DATABASE_URL` | PostgreSQL connection string |
| `POSTGRES_PASSWORD` | Only used by `docker-compose.yml` |
| `THROTTLE_TTL` | Rate limit window in milliseconds (default `60000`) |
| `THROTTLE_LIMIT` | Default requests allowed per window (default `100`) |
| `JWT_ACCESS_SECRET` | Secret for access tokens (32+ characters) |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens (32+ characters, different from the access one) |
| `JWT_ACCESS_EXPIRES_IN` | Access token lifetime in seconds (default `900`) |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token lifetime in seconds (default `604800`) |
| `CLOUDINARY_CLOUD_NAME` | From the Cloudinary dashboard |
| `CLOUDINARY_API_KEY` | From the Cloudinary dashboard |
| `CLOUDINARY_API_SECRET` | From the Cloudinary dashboard |

The app checks these on startup and refuses to start if a required one is missing or invalid.

## API overview

All routes start with `/api/v1`. Every route needs a `Bearer` access token unless marked public. Full request and response shapes are in Swagger at `/api/docs`.

### Auth

| Method | Route | Notes |
| --- | --- | --- |
| POST | `/auth/register` | Public |
| POST | `/auth/login` | Public |
| POST | `/auth/refresh` | Public. Body: `{ "refreshToken": "..." }` |
| POST | `/auth/logout` | Invalidates the refresh token |

### Users

| Method | Route | Notes |
| --- | --- | --- |
| GET | `/users/me` | My profile |
| PATCH | `/users/me` | Update first name, last name, bio |
| PUT | `/users/me/avatar` | Multipart, field `avatar` |
| DELETE | `/users/me/avatar` | Remove profile picture |
| GET | `/users/:id` | Public profile of any user |

### Posts

| Method | Route | Notes |
| --- | --- | --- |
| POST | `/posts` | Multipart: `content` and up to 4 `images` (5 MB each) |
| GET | `/posts` | Feed, paginated |
| GET | `/posts/user/:userId` | One user's posts, paginated |
| GET | `/posts/:id` | One post |
| PATCH | `/posts/:id` | Edit text (author only) |
| DELETE | `/posts/:id` | Delete (author only) |

### Comments

| Method | Route | Notes |
| --- | --- | --- |
| POST | `/posts/:postId/comments` | Add `parentId` to reply to a top-level comment |
| GET | `/posts/:postId/comments` | Top-level comments, paginated |
| GET | `/comments/:id/replies` | Replies of a comment, paginated |
| PATCH | `/comments/:id` | Edit (comment author only) |
| DELETE | `/comments/:id` | Comment author or post author |

### Reactions

| Method | Route | Notes |
| --- | --- | --- |
| PUT | `/posts/:postId/reaction` | Body: `{ "type": "LOVE" }`. Adds or swaps |
| DELETE | `/posts/:postId/reaction` | Remove my reaction |
| GET | `/posts/:postId/reactions` | Totals per type and my own reaction |
| GET | `/posts/:postId/reactions/users` | Who reacted. Optional `type` filter |

### Notifications

| Method | Route | Notes |
| --- | --- | --- |
| GET | `/notifications` | Mine, newest first, paginated |
| GET | `/notifications/unread-count` | For the bell badge |
| PATCH | `/notifications/read-all` | Mark everything as read |
| PATCH | `/notifications/:id/read` | Mark one as read |

### Health (public)

| Method | Route | Notes |
| --- | --- | --- |
| GET | `/health` | Checks the database and memory |
| GET | `/health/live` | Simple "is it running" check |

### Pagination

List routes use a cursor instead of page numbers:

```
GET /api/v1/posts?limit=10&cursor=<id of the last item you received>
```

The response is `{ "data": [...], "nextCursor": "<id>" | null }`. When `nextCursor` is `null`, there are no more items. `limit` is 1 to 50 (default 10).

## Real-time notifications

Connect to the `/notifications` namespace of the server (not under `/api/v1`) with your access token, and listen for the `notification` event:

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000/notifications', {
  auth: { token: accessToken },
});

socket.on('notification', (notification) => {
  console.log(notification);
});
```

The token can also be sent in an `Authorization: Bearer ...` header. Connections without a valid token are closed.

Notification types: `POST_REACTION`, `POST_COMMENT` and `COMMENT_REPLY`. You are never notified about your own actions, and changing a reaction refreshes the existing notification instead of adding a new one.

A quick test script is included. Replace the token with a current access token:

```bash
TOKEN="your_access_token" node scripts/socket-test.js
```

## Security and reliability

- Passwords are hashed with bcrypt (12 rounds)
- Refresh tokens are stored only as SHA-256 hashes, and logging out invalidates them
- Every route is protected by default. Public routes opt out with `@Public()`
- Rate limits per minute: register and login 5, avatar upload 5, posts 10, comments 20, reactions 30, everything else 100
- Helmet security headers, CORS limited to `FRONTEND_URL`, validation that rejects unknown fields
- Uploads accept only JPEG, PNG, WEBP and GIF, up to 5 MB, and failed uploads never leave orphan images in Cloudinary
- Winston writes to the terminal and to daily rotating files in `logs/`. Client errors (4xx) are warnings, server errors (5xx) are errors, and requests slower than one second are flagged

## Project structure

```
src/
├── auth/            register, login, refresh, logout, JWT strategies and guards
├── comments/        comments and replies
├── common/          pagination DTO, exception filter, logging interceptor
├── config/          settings, environment validation, CORS
├── health/          health checks
├── logger/          Winston setup
├── media/           Cloudinary upload and delete, upload rules
├── notifications/   REST endpoints, WebSocket gateway, notification service
├── posts/           posts and image attachments
├── prisma/          Prisma service
├── reactions/       emoji reactions
├── users/           profiles and avatars
├── app.module.ts
└── main.ts
prisma/              schema and migrations
scripts/             socket test script
test/                end-to-end tests
```

### Data model

`User`, `Post`, `PostImage`, `Comment` (replies point to a parent comment), `Reaction` (one per user per post) and `Notification`. Deleting a user, post or comment removes everything that belongs to it.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run start:dev` | Run with auto-reload |
| `npm run build` | Compile to `dist/` |
| `npm run test:e2e` | End-to-end tests (needs the database running) |
| `npx prisma migrate dev` | Create and apply a migration locally |
| `npx prisma migrate deploy` | Apply migrations in production |

## Docker

```bash
docker compose up --build
```

This starts the API on port 3000 and PostgreSQL (exposed on host port 5434). Set `POSTGRES_PASSWORD` in `.env` first. Migrations run automatically on startup.

## Deployment

The API is a normal long-running Node server with WebSockets, so it needs a host that keeps processes alive (for example Render, Railway or Fly.io). Serverless platforms such as Vercel cannot hold WebSocket connections.

Example with Render and a hosted PostgreSQL such as Neon:

- **Build command:** `npm install --include=dev && npx prisma generate && npm run build && mkdir -p dist/generated && cp -r src/generated/. dist/generated/`
- **Start command:** `npx prisma migrate deploy && node dist/main.js`
- Set every variable from the table above, with a production `DATABASE_URL` and `FRONTEND_URL` set to your deployed frontend address (no trailing slash)
- Use new random JWT secrets in production, never the local ones

## Author

Michael Agwogie ([@michael-lfc](https://github.com/michael-lfc))
