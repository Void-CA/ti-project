FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/contracts/package.json packages/contracts/
COPY packages/simulation/package.json packages/simulation/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY simulator/package.json simulator/

RUN pnpm install --frozen-lockfile

COPY tsconfig.base.json ./
COPY packages packages
COPY apps/api apps/api

RUN pnpm build:packages \
  && pnpm --filter @ciberlab/api prisma:generate \
  && pnpm --filter @ciberlab/api build

WORKDIR /app/apps/api

ENV NODE_ENV=production
EXPOSE 3001

HEALTHCHECK --interval=10s --timeout=4s --start-period=25s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3001/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["sh", "-c", "pnpm exec prisma migrate deploy && pnpm exec tsx prisma/seed-if-empty.ts && pnpm start"]
