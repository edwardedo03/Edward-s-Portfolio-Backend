
# =========================================
# BASE: Node.js 22 + OpenSSL
# =========================================
FROM node:22-bookworm-slim AS base

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*


# =========================================
# DEPENDENCIES: Install all packages
# =========================================
FROM base AS dependencies

COPY package.json package-lock.json ./

RUN npm ci


# =========================================
# BUILD: Generate Prisma + Build NestJS
# =========================================
FROM dependencies AS build

COPY . .

# Dummy URL hanya untuk Prisma Client generation.
# Tidak digunakan untuk koneksi database production.
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public" \
    npx prisma generate

RUN npm run build


# =========================================
# MIGRATE: Prisma migration image
# =========================================
FROM build AS migrate

ENV NODE_ENV=production

CMD ["npx", "prisma", "migrate", "deploy"]


# =========================================
# PRODUCTION DEPENDENCIES
# =========================================
FROM base AS production-dependencies

ENV NODE_ENV=production

COPY package.json package-lock.json ./

RUN npm ci --omit=dev \
    && npm cache clean --force


# =========================================
# RUNTIME: Final NestJS application
# =========================================
FROM base AS runtime

ENV NODE_ENV=production
ENV PORT=3000

WORKDIR /app

COPY --from=production-dependencies --chown=node:node /app/node_modules ./node_modules

COPY --from=build --chown=node:node /app/dist ./dist

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/main.js"]
