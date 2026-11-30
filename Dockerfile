FROM node:22-alpine AS base
WORKDIR /app
RUN apk add --no-cache openssl
COPY package*.json ./
COPY prisma/ ./prisma/
RUN npm ci --no-audit --no-fund && npx prisma generate
COPY --chown=node:node . .
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS worker
ENV NODE_ENV=production
USER node
CMD ["npm", "run", "worker"]

FROM base AS app
RUN npm run build && chown -R node:node .next
ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["npm", "start"]
