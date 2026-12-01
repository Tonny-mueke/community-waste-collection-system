# Builds the website, then runs the server that serves it.
FROM node:22-slim AS website
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev
COPY server ./
COPY --from=website /app/dist /app/dist
USER node
EXPOSE 5000
CMD ["node", "server.js"]
