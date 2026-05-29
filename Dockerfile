FROM node:20-alpine

WORKDIR /app

# Install dependencies first (layer cache)
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund

# Copy source
COPY server.js ./
COPY cache/ ./cache/
COPY services/ ./services/

EXPOSE 3001

CMD ["node", "server.js"]
