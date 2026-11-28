# tripleC 正式版映像（本機部署用，搭配 docker-compose.prod.yml）
# 同一份 Dockerfile 用 target 分成兩個映像：
#   web：React 打包成靜態檔，由 nginx 提供（圖片不放進映像，執行時掛載 ccc/public）
#   api：Express 後端，只放 ccc/db 與執行需要的套件
# 建置時送進來的檔案由 docker/prod.Dockerfile.dockerignore 控制。

# ---------- 安裝相依套件（web 打包與 api 共用） ----------
FROM node:20-bookworm AS deps
WORKDIR /app/ccc
COPY ccc/package.json ccc/package-lock.json ./
# 部分舊套件宣告的相依版本互相衝突，需要 --legacy-peer-deps
RUN npm ci --legacy-peer-deps --no-audit --no-fund

# ---------- 打包前端 ----------
FROM deps AS build
COPY ccc/config-overrides.js ./
COPY ccc/src ./src
# 只有 index.html、manifest、icon 等少數檔案會進來；商品與故事圖片在執行時由 nginx 從掛載的 ccc/public 讀取
COPY ccc/public ./public
RUN npm run build

# ---------- 前端：nginx ----------
FROM nginx:1.27-alpine AS web
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/ccc/build /usr/share/nginx/html
EXPOSE 80

# ---------- 後端：Express ----------
FROM node:20-bookworm-slim AS api
ENV NODE_ENV=production \
    TZ=Asia/Taipei
WORKDIR /app/ccc
COPY --from=deps /app/ccc/node_modules ./node_modules
COPY ccc/package.json ./
COPY ccc/db ./db
WORKDIR /app/ccc/db
EXPOSE 5500
CMD ["node", "server.js"]
