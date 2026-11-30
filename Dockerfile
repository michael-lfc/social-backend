# Single-stage build: avoids copying node_modules between stages,
# which is very slow on some Windows setups.
FROM node:22-slim AS build
WORKDIR /app

COPY package*.json ./

# Use a mirror + retry loop to survive flaky registry connections (ECONNRESET)
RUN npm config set registry https://registry.npmmirror.com \
  && for i in 1 2 3 4 5; do \
       npm ci && break || { echo "npm ci failed (attempt $i), retrying..."; rm -rf node_modules; sleep 15; }; \
     done

COPY . .

# prisma.config.ts reads DATABASE_URL, so a placeholder is needed at build time
RUN DATABASE_URL="postgresql://user:pass@localhost:5432/db" npx prisma generate \
  && npm run build \
  && mkdir -p dist/generated \
  && cp -r src/generated/. dist/generated/

ENV NODE_ENV=production

RUN mkdir -p logs && chown node:node logs
USER node

EXPOSE 3000

# Apply any new database migrations, then start the API
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]