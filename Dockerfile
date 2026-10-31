# Multi-stage production Dockerfile for Naksha 3D Digital Twin

# 1. Base Node.js 22 Alpine environment (matches Cesium 1.146 engine requirement)
FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat wget
WORKDIR /app

# 2. Dependencies layer
FROM base AS deps
COPY package.json package-lock.json ./
COPY scripts ./scripts
RUN npm ci

# 3. Build layer (compiles Next.js standalone and copies Cesium assets)
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
RUN npm run build

# 4. Minimal Production Runner
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Non-root user for hardened container security
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy static assets and standalone bundle
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/db/health || exit 1

CMD ["node", "server.js"]
