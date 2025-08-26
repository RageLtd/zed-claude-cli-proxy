# Multi-stage build for production optimization
FROM oven/bun:1.1.39-alpine AS base

# Set working directory
WORKDIR /app

# Copy package files first for better caching
COPY package.json bun.lock ./

# Install dependencies in a separate layer
FROM base AS deps
RUN bun install --frozen-lockfile --production

# Build stage
FROM base AS build
COPY . .
RUN bun install --frozen-lockfile
RUN bun run build 2>/dev/null || true

# Production stage
FROM oven/bun:1.1.39-alpine AS production

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
  adduser -S bunuser -u 1001 -G nodejs

# Set working directory
WORKDIR /app

# Copy built application and dependencies
COPY --from=deps --chown=bunuser:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=bunuser:nodejs /app .

# Create logs directory
RUN mkdir -p /app/logs && chown bunuser:nodejs /app/logs

# Switch to non-root user
USER bunuser

# Expose the port
EXPOSE 1234

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD bun fetch http://localhost:1234/health || exit 1

# Start the application
CMD ["bun", "run", "index.ts"]
