import { defineConfig } from 'vite';

// base: './' —— 构建产物用相对路径，可直接放到任意静态托管根目录 / 子目录 / 本地静态服务器
export default defineConfig({
  base: './',
  build: { outDir: 'dist', assetsDir: 'assets' },
});