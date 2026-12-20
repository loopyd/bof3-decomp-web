FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit

FROM dependencies AS development
COPY --chown=node:node . .
RUN mkdir -p /app/node_modules/.vite /app/node_modules/.vite-temp && chown node:node /app/node_modules/.vite /app/node_modules/.vite-temp
USER node
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

FROM dependencies AS build
COPY . .
RUN npm run build

FROM scratch AS static
COPY --from=build /app/dist/ /
