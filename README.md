# demo-app

쿠버네티스 구축·배포 실습용 할 일 목록 앱이다. Vite + React로 만들고, 빌드 결과(정적 파일)를 nginx가 서비스한다.
배포 매니페스트는 [demo-deploy](https://github.com/PhillipKwon/demo-deploy) 저장소에 있다.

## 화면
- 할 일 추가, 완료 표시, 삭제, 필터(전체·할 일·완료), 완료 항목 지우기
- 할 일은 브라우저(localStorage)에 저장한다. 서버에는 상태가 없어 Pod를 늘리거나 바꿔도 데이터 문제가 없다
- 아래쪽에 버전, 빌드 태그, 응답한 Pod·노드·Pod IP를 보여 준다. 트랙(stable/canary)에 따라 강조색이 바뀐다

## 값이 정해지는 시점
| 값 | 정해지는 시점 | 넣는 곳 |
|---|---|---|
| 버전 | 빌드 | `package.json`의 `version` → `vite.config.js`의 `define` |
| 빌드 태그 | 빌드 | `docker build --build-arg BUILD_TAG=...` → `vite.config.js`의 `define` |
| Pod, 노드, Pod IP, 트랙 | 컨테이너 시작 | Deployment `env`(Downward API) → nginx 템플릿(envsubst) → `/api/info` |

## 경로 (nginx)
| 경로 | 내용 |
|---|---|
| `/` | 앱 화면. 없는 경로도 `index.html`로 보낸다(SPA) |
| `/api/info` | `{"pod": "...", "node": "...", "podIP": "...", "track": "stable", "build": "..."}` |
| `/healthz` | `ok` (readiness, liveness probe용) |

## 자동 배포 시연
`src/App.jsx`의 `RELEASE_NOTE` 문구를 바꿔 push하면 CI/CD가 새 이미지를 빌드해 배포하고, 화면의 배포 메모와 빌드 태그가 바뀐다.

## 파일
| 파일 | 내용 |
|---|---|
| `src/App.jsx`, `src/App.css` | 화면과 동작 |
| `vite.config.js` | 빌드 설정, 버전·빌드 태그를 코드에 넣음 |
| `nginx/default.conf.template` | nginx 설정 틀 (8080, `/healthz`, `/api/info`, 캐시, SPA) |
| `Dockerfile` | 2단계 빌드: Node로 빌드 → nginx-unprivileged로 실행 |
| `package-lock.json` | 의존성 버전 고정 (`npm ci`가 이 파일대로 설치) |

## 로컬 개발
```bash
npm install
npm run dev        # http://localhost:5173 (/api/info가 없어 '서버 정보 없음'으로 보임)
npm run build      # dist/ 생성
```

## 이미지 빌드
노드가 amd64라서 이미지는 bastion(amd64)에서 만든다.
```bash
docker build --build-arg BUILD_TAG=manual-0.1.0 -t docker.io/phillip0919/demo-app:0.1.0 .
docker run --rm -p 18080:8080 -e APP_TRACK=canary docker.io/phillip0919/demo-app:0.1.0
docker push docker.io/phillip0919/demo-app:0.1.0
```
