# ─────────────────────────────────────────────────────────────────────────────
# BeeMonitor Backend – Dockerfile
# Multi-stage build: deps → production image
# ─────────────────────────────────────────────────────────────────────────────

# ---- Stage 1: install dependencies ----------------------------------------
FROM node:20-alpine AS deps

WORKDIR /app

# Copy manifests first to leverage Docker layer cache
COPY package*.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# ---- Stage 2: production image --------------------------------------------
FROM node:20-alpine AS production

LABEL maintainer="BeeMonitor Team"
LABEL description="BeeMonitor backend: Express REST API + MQTT subscriber"

# Create a non-root user for security
RUN addgroup -S beemonitor && adduser -S beemonitor -G beemonitor

WORKDIR /app

# Copy installed node_modules from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy application source
COPY src/ ./src/
COPY package.json ./

# Own the working directory
RUN chown -R beemonitor:beemonitor /app

USER beemonitor

# Expose the API port (matches PORT env var default)
EXPOSE 3001

# Healthcheck – Docker will mark the container unhealthy if this fails
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:3001/health || exit 1

# Start the server
CMD ["node", "src/index.js"]
