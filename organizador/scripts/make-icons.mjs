// Gera os ícones PNG do PWA a partir de public/favicon.svg (usa o Playwright).
import { chromium } from '@playwright/test'

const glyph = (size, full) => {
  // full=true: fundo sangrando até a borda (maskable, glifo na zona segura)
  const radius = full ? 0 : size * 0.22
  const fs = size * (full ? 0.42 : 0.53)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#6f9e86"/><text x="${size / 2}" y="${size * (full ? 0.62 : 0.68)}" text-anchor="middle" font-family="Lexend, 'Helvetica Neue', Arial, sans-serif" font-size="${fs}" font-weight="200" fill="#fff">11</text></svg>`
}
const jobs = [
  ['public/icon-192.png', 192, false],
  ['public/icon-512.png', 512, false],
  ['public/icon-512-maskable.png', 512, true],
  ['public/apple-touch-icon.png', 180, true], // iOS aplica a própria máscara
]
const browser = await chromium.launch()
const page = await browser.newPage()
await page.goto('https://fonts.googleapis.com/css2?family=Lexend:wght@200&display=swap').catch(() => {})
for (const [path, size, full] of jobs) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<body style="margin:0;background:transparent">${glyph(size, full)}</body>`)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path, omitBackground: true })
}
await browser.close()
