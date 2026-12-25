# $BUILDPLATFORM: the output is static files, so any computer can build it natively
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
# production uses .env.production, staging uses .env.staging
ARG BUILD_MODE=production
RUN npm run build -- --mode "$BUILD_MODE"

FROM caddy:2-alpine
COPY --from=build /app/dist /srv
COPY Caddyfile /etc/caddy/Caddyfile
EXPOSE 80
