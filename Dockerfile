# demo-app 이미지. 두 단계(multi-stage)로 만든다.
#   1단계 build: Node로 의존성을 설치하고 Vite로 정적 파일(dist/)을 빌드한다
#   2단계 run  : nginx(root 아님)가 dist/를 서비스한다. Node, 소스, node_modules는 최종 이미지에 남지 않는다

# ---------- 1단계: 빌드 ----------
FROM node:26-alpine AS build
WORKDIR /src
# 의존성 목록만 먼저 복사해 설치한다. 소스만 바뀐 빌드는 이 층을 캐시에서 다시 쓴다
COPY package.json package-lock.json ./
# package-lock.json에 적힌 버전 그대로 설치한다 (재현 가능한 빌드)
RUN npm ci --no-audit --no-fund
COPY . .
# Jenkins가 넘겨 주는 빌드 번호-커밋. vite.config.js가 화면에 박아 넣는다
ARG BUILD_TAG=dev
ENV BUILD_TAG=${BUILD_TAG}
RUN npm run build

# ---------- 2단계: 실행 ----------
FROM nginxinc/nginx-unprivileged:1.30-alpine
# nginx 설정 틀. 컨테이너가 시작할 때 환경변수 자리를 값으로 채워 conf.d/default.conf를 만든다
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
# 1단계에서 만든 정적 파일만 가져온다
COPY --from=build /src/dist /usr/share/nginx/html
ARG BUILD_TAG=dev
# /api/info의 기본값. 쿠버네티스에서는 Deployment의 env(Downward API)가 덮어쓴다.
# 값이 비어 있으면 nginx가 그 자리를 자기 변수로 읽다가 시작에 실패하므로 기본값을 꼭 둔다.
# AUTOTUNE: nginx worker 수를 노드 CPU 수가 아니라 컨테이너 CPU 제한(cgroup)에 맞춘다
ENV BUILD_TAG=${BUILD_TAG} \
    APP_TRACK=local \
    POD_NAME=local \
    NODE_NAME=- \
    POD_IP=- \
    NGINX_ENTRYPOINT_WORKER_PROCESSES_AUTOTUNE=1
EXPOSE 8080
