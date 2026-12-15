# syntax=docker/dockerfile:1
# ─────────────────────────────────────────────────────────────
#  Plataforma de la empresa: `api` (empresa-api) y `web` (landing + panel).
#  Se construye desde la raíz del repositorio; lo hace docker-compose.yml.
#  Ningún portal de colegios se publica: de `colegios/` solo se leen las
#  fuentes que la landing necesita al compilar (marca y demostración animada).
# ─────────────────────────────────────────────────────────────
FROM node:24-alpine AS manifiestos
WORKDIR /app
# npm comprueba el candado contra todos los paquetes del monorepo.
COPY package.json package-lock.json ./
COPY colegios/backend/package.json colegios/backend/
COPY colegios/packages/api/package.json colegios/packages/api/
COPY colegios/apps/portal-admin/package.json colegios/apps/portal-admin/
COPY colegios/apps/portal-alumnos/package.json colegios/apps/portal-alumnos/
COPY colegios/apps/portal-padres/package.json colegios/apps/portal-padres/
COPY colegios/apps/portal-profesores/package.json colegios/apps/portal-profesores/
COPY empresa/api/package.json empresa/api/
COPY empresa/web/package.json empresa/web/
COPY empresa/landing/package.json empresa/landing/

# ── API ──────────────────────────────────────────────────────
FROM manifiestos AS compilar-api
RUN npm ci --ignore-scripts --no-audit --no-fund -w empresa-api
COPY empresa/api empresa/api
RUN npm run build -w empresa-api

FROM manifiestos AS dependencias-api
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund -w empresa-api

FROM node:24-alpine AS api
ENV NODE_ENV=production
WORKDIR /app/empresa/api
COPY --from=dependencias-api /app/node_modules /app/node_modules
COPY --from=compilar-api /app/empresa/api/package.json ./
COPY --from=compilar-api /app/empresa/api/dist ./dist
COPY --from=compilar-api /app/empresa/api/assets ./assets
USER node
EXPOSE 3100
CMD ["node", "--enable-source-maps", "dist/main"]

# ── Landing y panel ──────────────────────────────────────────
FROM manifiestos AS compilar-web
RUN npm ci --ignore-scripts --no-audit --no-fund \
      -w empresa-web -w landing-page -w portal-alumnos -w @kooaly/api
COPY colegios/packages/api colegios/packages/api
COPY colegios/apps/portal-alumnos colegios/apps/portal-alumnos
COPY empresa/web empresa/web
COPY empresa/landing empresa/landing
# Los datos ficticios de la demostración animada.
COPY empresa/landing-preview/demo.ts empresa/landing-preview/
ARG SITIO=https://kooalyedu.com
RUN cd empresa/web && VITE_BASE=/panel/ VITE_LANDING_URL="$SITIO" npx vite build
RUN cd empresa/landing && VITE_EMPRESA_URL=/panel npx vite build

FROM nginxinc/nginx-unprivileged:stable-alpine AS web
COPY empresa/despliegue/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=compilar-web /app/empresa/landing/dist /srv/kooaly
COPY --from=compilar-web /app/empresa/web/dist /srv/kooaly/panel
EXPOSE 8080
