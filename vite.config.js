// Vite 빌드 설정
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'))

export default defineConfig({
  plugins: [react()],
  // 빌드할 때 코드에 값을 박아 넣는다(build-time 값).
  // 이미지마다 다르고, 같은 이미지로 뜬 Pod끼리는 같다.
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    // Dockerfile이 --build-arg BUILD_TAG 값을 환경변수로 넘겨 준다. 없으면 dev
    __BUILD_TAG__: JSON.stringify(process.env.BUILD_TAG || 'dev'),
  },
})
