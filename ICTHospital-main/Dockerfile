# Multi-stage Dockerfile for ICTHospital MERN Stack (Builds React + Serves Express/Socket.IO)
FROM node:22-alpine AS client-build
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app/server
ENV NODE_ENV=production
ENV SERVE_CLIENT=true

COPY server/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY server/ ./
COPY --from=client-build /app/client/dist /app/client/dist

EXPOSE 5000
CMD ["node", "server.js"]

