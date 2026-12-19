FROM node:24-slim AS builder
WORKDIR /app
COPY . /app/
RUN corepack enable && yarn --immutable && yarn build

FROM nginx:1.31.8-alpine@sha256:fed7e14be83cbd2661a75cdc5b872d936cf155d46c327084d30b8df19ae88d72
WORKDIR /usr/share/nginx/html
COPY --from=builder /app/dist /usr/share/nginx/html/
