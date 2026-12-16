import { defineConfig } from "vite";

// base: "./" 는 GitHub Pages처럼 주소 뒤에 저장소 이름이 붙어도 파일을 찾게 해요.
export default defineConfig({
  base: "./",
  server: { host: true },
  build: { chunkSizeWarningLimit: 2000 }
});
