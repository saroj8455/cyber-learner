# Stage 1: build. Angular 17 supports Node 18 and 20. Nothing from this stage is shipped except dist/.
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY angular.json tsconfig.json tsconfig.app.json ./
COPY public public
COPY src src
RUN npm run build

# Stage 2: serve
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/cyber-learner/browser /usr/share/nginx/html
# Licence notices of the open-source parts, served next to the site
COPY --from=build /app/dist/cyber-learner/3rdpartylicenses.txt /usr/share/nginx/html/licenses.txt
COPY --from=build /app/node_modules/@fontsource-variable/overpass/LICENSE /usr/share/nginx/html/font-license.txt
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=3s CMD wget -qO /dev/null http://127.0.0.1:8080/ || exit 1
