FROM node:22-alpine AS build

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
COPY simulator simulator

RUN pnpm build:packages && pnpm --filter @ciberlab/simulator build

FROM node:22-alpine

RUN corepack enable

WORKDIR /app

COPY --from=build /app /app

WORKDIR /app/simulator

ENV NODE_ENV=production
CMD ["node", "dist/index.js"]
