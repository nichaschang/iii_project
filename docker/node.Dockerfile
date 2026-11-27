# tripleC 前後端共用的 Node 開發映像。
# 只先複製套件清單並安裝相依套件（可被 Docker 快取），原始碼在執行時由 docker-compose 掛載進來。
FROM node:20-bookworm

WORKDIR /app/ccc

COPY ccc/package.json ccc/package-lock.json ./

# 部分舊套件宣告的相依版本互相衝突，需要 --legacy-peer-deps
RUN npm ci --legacy-peer-deps --no-audit --no-fund

EXPOSE 3000 5500
