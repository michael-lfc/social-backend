# Social App Backend

A Facebook-style social network API. Users can register, post text and photos, react with six emojis, comment and reply, and receive live notifications over WebSocket.

Built with **NestJS**, **PostgreSQL** and **Prisma 7**.

## Production Deployment

The backend is deployed on Vercel.

| Resource | URL |
|---|---|
| Live Health Check | https://social-backend-gray.vercel.app/api/v1/health/live |
| Application Health Check | https://social-backend-gray.vercel.app/api/v1/health |
| Swagger API Documentation | https://social-backend-gray.vercel.app/api/docs |

## Features

- **Authentication:** Register, login, logout, JWT access tokens (15 minutes) and refresh tokens (7 days).
- **Profiles:** Edit name and bio, upload, change or remove a profile picture (Cloudinary).
- **Posts:** Text and up to 4 images per post, edit the text, delete posts.
- **Feed:** Newest first, cursor-based pagination.
- **Comments:** One level of replies, edit and delete comments.
- **Reactions:** LIKE, LOVE, HAHA, WOW, SAD, ANGRY. One reaction per user per post.
- **Live notifications:** Reactions, comments and replies, pushed over Socket.IO, with unread count and mark-as-read.
- **Production basics:** Rate limiting, Winston logging, Helmet, input validation, health checks and Swagger documentation.

## Tech Stack

| Area | Technology |
|---|---|
| Framework | NestJS (TypeScript) |
| Database | PostgreSQL with Prisma 7 (`@prisma/adapter-pg`) |
| Authentication | Passport JWT, bcrypt |
| File Storage | Cloudinary |
| Real-time | Socket.IO (`@nestjs/websockets`) |
| Logging | Winston |
| Rate Limiting | `@nestjs/throttler` |
| Validation | `class-validator`, `class-transformer` |
| API Documentation | Swagger (`@nestjs/swagger`) |
| Health Checks | Terminus |

## Getting Started

### Prerequisites

- Node.js 22 or newer
- PostgreSQL (local or hosted, such as Neon)
- Cloudinary account

### Installation

```bash
git clone https://github.com/michael-lfc/social-backend.git
cd social-backend
npm install
cp .env.example .env
```

Configure your environment variables in `.env`.

Generate JWT secrets:

```bash
openssl rand -hex 48
```

Create an empty database and run:

```bash
npx prisma migrate dev
npx prisma generate
npm run start:dev
```

The API runs locally at:

`http://localhost:3000/api/v1`

Swagger documentation:

`http://localhost:3000/api/docs`

**Note:** Prisma 7 does not generate the client automatically after a migration. Run `npx prisma generate` after every `migrate dev`.

## Environment Variables

| Variable | Description |
|---|---|
| `NODE_ENV` | `development` or `production` |
| `PORT` | Server port (default `3000`) |
| `FRONTEND_URL` | Frontend address allowed by CORS and WebSocket |
| `DATABASE_URL` | PostgreSQL connection string |
| `THROTTLE_TTL` | Rate limit window in milliseconds |
| `THROTTLE_LIMIT` | Default requests per window |
| `JWT_ACCESS_SECRET` | Access token secret |
| `JWT_REFRESH_SECRET` | Refresh token secret |
| `JWT_ACCESS_EXPIRES_IN` | Access token lifetime in seconds |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token lifetime in seconds |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |

## API Overview

All API routes start with `/api/v1`.

Every route requires a Bearer access token unless explicitly marked public.

Full request and response specifications are available in the [Swagger API Documentation](https://social-backend-gray.vercel.app/api/docs).

### Authentication

| Method | Route | Description |
|---|---|---|
| POST | `/auth/register` | Register |
| POST | `/auth/login` | Login |
| POST | `/auth/refresh` | Refresh access token |
| POST | `/auth/logout` | Invalidate refresh token |

### Users

| Method | Route | Description |
|---|---|---|
| GET | `/users/me` | Get my profile |
| PATCH | `/users/me` | Update profile |
| PUT | `/users/me/avatar` | Upload/change avatar |
| DELETE | `/users/me/avatar` | Remove avatar |
| GET | `/users/:id` | Get public profile |

### Posts

| Method | Route | Description |
|---|---|---|
| POST | `/posts` | Create post |
| GET | `/posts` | Get feed |
| GET | `/posts/user/:userId` | Get user's posts |
| GET | `/posts/:id` | Get single post |
| PATCH | `/posts/:id` | Edit post |
| DELETE | `/posts/:id` | Delete post |

### Comments

| Method | Route | Description |
|---|---|---|
| POST | `/posts/:postId/comments` | Add comment or reply |
| GET | `/posts/:postId/comments` | Get comments |
| GET | `/comments/:id/replies` | Get replies |
| PATCH | `/comments/:id` | Edit comment |
| DELETE | `/comments/:id` | Delete comment |

### Reactions

| Method | Route | Description |
|---|---|---|
| PUT | `/posts/:postId/reaction` | Add or change reaction |
| DELETE | `/posts/:postId/reaction` | Remove reaction |
| GET | `/posts/:postId/reactions` | Get reaction totals |
| GET | `/posts/:postId/reactions/users` | Get users who reacted |

### Notifications

| Method | Route | Description |
|---|---|---|
| GET | `/notifications` | Get notifications |
| GET | `/notifications/unread-count` | Get unread count |
| PATCH | `/notifications/read-all` | Mark all as read |
| PATCH | `/notifications/:id/read` | Mark one as read |

### Health Checks

| Method | Route | Description |
|---|---|---|
| GET | `/health` | Check database and memory |
| GET | `/health/live` | Check application availability |

## Real-time Notifications

The application uses Socket.IO to deliver real-time notifications.

Connect to the `/notifications` namespace using an access token.

```typescript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000/notifications', {
  auth: {
    token: accessToken,
  },
});

socket.on('notification', (notification) => {
  console.log(notification);
});
```

Notification types:

- `POST_REACTION`
- `POST_COMMENT`
- `COMMENT_REPLY`

Users are not notified about their own actions.

## Security and Reliability

- Password hashing with bcrypt (12 rounds).
- Refresh tokens stored as SHA-256 hashes.
- JWT authentication and protected routes.
- Rate limiting on sensitive endpoints.
- Helmet security headers.
- CORS configuration.
- Request validation using `class-validator`.
- Cloudinary image upload validation.
- Winston logging with daily rotating files.
- Health monitoring endpoints.

## Project Structure

```text
src/
├── auth/
├── comments/
├── common/
├── config/
├── health/
├── logger/
├── media/
├── notifications/
├── posts/
├── prisma/
├── reactions/
├── users/
├── app.module.ts
└── main.ts

prisma/
scripts/
test/
```

## Available Scripts

| Command | Description |
|---|---|
| `npm run start:dev` | Start development server |
| `npm run build` | Build application |
| `npm run test:e2e` | Run end-to-end tests |
| `npx prisma migrate dev` | Create/apply local migrations |
| `npx prisma migrate deploy` | Apply production migrations |
| `npx prisma generate` | Generate Prisma client |

## Docker

```bash
docker compose up --build
```

Starts the API and PostgreSQL using Docker Compose.

## Deployment

The application is deployed on Vercel with PostgreSQL hosted on Neon.

Production resources:

- Backend: https://social-backend-gray.vercel.app
- Live Health: https://social-backend-gray.vercel.app/api/v1/health/live
- Application Health: https://social-backend-gray.vercel.app/api/v1/health
- Swagger Documentation: https://social-backend-gray.vercel.app/api/docs

**Note:** Vercel serverless functions do not support persistent WebSocket connections. For production deployments requiring continuous Socket.IO connections, use a long-running hosting platform such as Render, Railway or Fly.io.

## Author

**Michael Agwogie**

GitHub: [@michael-lfc](https://github.com/michael-lfc)
