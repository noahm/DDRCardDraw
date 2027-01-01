FROM node:24-slim AS builder
WORKDIR /app
COPY . /app/
RUN corepack enable && yarn --immutable && yarn build

FROM nginx:1.31.11-alpine@sha256:25a0ee122bb000ec1286aa01f6dd34c8e01fb1a2c730e723398c513093cdc2c8
WORKDIR /usr/share/nginx/html
COPY --from=builder /app/dist /usr/share/nginx/html/
