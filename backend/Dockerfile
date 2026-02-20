# Backend - Node.js API
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
# Exclude dev and test files if present
RUN rm -rf node_modules/.cache 2>/dev/null || true

EXPOSE 3000

ENV NODE_ENV=production
CMD ["node", "server.js"]
