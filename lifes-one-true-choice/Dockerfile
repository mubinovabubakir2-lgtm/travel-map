# Life’s One True Choice - production image
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

# dependencies first (better layer caching)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server ./server
COPY public ./public

# SQLite data directory - mount a volume here so data survives restarts
RUN mkdir -p /app/data && chown -R node:node /app/data
USER node

ENV PORT=4173
EXPOSE 4173

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:4173/api/health || exit 1

CMD ["node", "server/index.js"]
