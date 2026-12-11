import { defineConfig, devices } from '@playwright/test'

// Teste offline contra o build de produção (service worker só existe no build).
export default defineConfig({
  testDir: 'e2e',
  testMatch: 'offline.spec.ts',
  use: { baseURL: 'http://localhost:4317', trace: 'off', ...devices['Pixel 7'], hasTouch: false, isMobile: false },
  projects: [{ name: 'chromium-pwa', use: { browserName: 'chromium' } }],
  webServer: {
    command: 'VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npm run build && npx vite preview --port 4317 --strictPort',
    url: 'http://localhost:4317',
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
