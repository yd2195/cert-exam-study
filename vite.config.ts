import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base './' : GitHub Pages 하위 경로, Vercel 루트 어디에 올려도 동작 (해시 라우팅 사용)
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg'],
      manifest: {
        name: '검정시험 학습',
        short_name: '검정학습',
        description: '운전면허 학과시험 등 검정시험 문제은행 풀이·오답·별점 복습',
        lang: 'ko',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#2457d6',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 앱 셸은 미리 캐시, 문제 데이터·이미지는 처음 볼 때 캐시 (오프라인 재사용)
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        globIgnores: ['exams/**'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/exams/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'exam-data', expiration: { maxEntries: 2000 } },
          },
        ],
      },
    }),
  ],
});
