FROM node:20-alpine

WORKDIR /app

# Install dependencies first (layer cache)
COPY package*.json ./
RUN npm ci --omit=dev

# Copy source
COPY server.js models-map.js ./

EXPOSE 3001

CMD ["node", "server.js"]
