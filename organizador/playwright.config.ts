import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  testIgnore: 'offline.spec.ts',
  use: { baseURL: 'http://localhost:5179', trace: 'off', ...devices['Pixel 7'], hasTouch: false, isMobile: false },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    // modo somente local: sem Supabase
    command: 'VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npm run dev -- --port 5179 --strictPort',
    url: 'http://localhost:5179',
    reuseExistingServer: false,
  },
})
