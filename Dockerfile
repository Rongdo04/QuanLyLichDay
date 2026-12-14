# Đóng gói phần mềm thành image Docker.
#   Build:  docker build -t quanlylichday .
#   Chạy:   docker compose up -d   (xem docker-compose.yml)
# Dữ liệu nằm ở /data trong container: luôn gắn volume vào đó để không mất khi cập nhật image.

# ---- 1. Build giao diện: kết quả là HTML/JS, giống nhau trên mọi kiến trúc → build một lần trên máy build
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS giao-dien
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --no-audit --no-fund --ignore-scripts
COPY client client
# Giao diện dùng chung một số hàm tính toán với server (client/src/lib/nghiepVu.ts)
COPY server/src server/src
RUN npm run build -w client

# ---- 2. Thư viện chạy server cho đúng kiến trúc đích (better-sqlite3 là mã máy: amd64 / arm64)
FROM node:22-bookworm-slim AS thu-vien
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --no-audit --no-fund --omit=dev -w server --include-workspace-root=false && npm cache clean --force

# ---- 3. Image chạy thật
FROM node:22-bookworm-slim
# tzdata: giờ Việt Nam cho Node và SQLite (datetime 'localtime')
RUN apt-get update && apt-get install -y --no-install-recommends tzdata && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    TZ=Asia/Ho_Chi_Minh \
    HOST=0.0.0.0 \
    PORT=3000 \
    DATA_DIR=/data \
    TRUST_PROXY="loopback, uniquelocal"
WORKDIR /app
COPY --from=thu-vien /app/node_modules node_modules
COPY package.json ./
COPY server server
COPY --from=giao-dien /app/client/dist client/dist
# Thư mục dữ liệu thuộc người dùng node (không chạy bằng root); volume mới tạo sẽ nhận quyền này
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/suc-khoe').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
WORKDIR /app/server
CMD ["/app/node_modules/.bin/tsx", "src/index.ts"]
