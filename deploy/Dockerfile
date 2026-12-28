# 构建上下文必须是仓库根目录：
#   docker build -f deploy/Dockerfile -t go-diagram-demo .
# 子路径部署：
#   docker build -f deploy/Dockerfile --build-arg DEMO_BASE=/go-diagram/ \
#       --build-arg NGINX_CONF=deploy/nginx.subpath.conf -t go-diagram-demo .
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json yarn.lock .npmrc ./
RUN yarn install --frozen-lockfile --non-interactive
COPY . .
ARG DEMO_BASE=root
ARG BAIDU_TONGJI_ID=
RUN DEMO_BASE="${DEMO_BASE}" BAIDU_TONGJI_ID="${BAIDU_TONGJI_ID}" \
    npx vite build --config vite.pages.mjs \
    && test -f dist-pages/index.html

FROM nginx:1.27-alpine
ARG NGINX_CONF=deploy/nginx.conf
COPY --from=build /app/dist-pages /usr/share/nginx/html
COPY ${NGINX_CONF} /etc/nginx/conf.d/default.conf
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
