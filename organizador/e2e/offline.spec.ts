import { expect, test } from '@playwright/test'

// Roda contra `vite preview` do build de produção (playwright.pwa.config.ts).
// Modo somente local (sem Supabase): não há outbox/servidor, então verificamos
// que a edição feita offline persiste após recarregar offline.

test('PWA instalável: manifesto, ícones e service worker', async ({ page, request }) => {
  await page.goto('/')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(href).toBeTruthy()
  const res = await request.get(new URL(href!, page.url()).toString())
  expect(res.ok()).toBe(true)
  const m = await res.json()
  expect(m).toMatchObject({ name: 'Organizador', display: 'standalone', lang: 'pt-BR', start_url: '/' })
  const sizes = m.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes}${i.purpose ? ':' + i.purpose : ''}`)
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512', '512x512:maskable']))
  for (const icon of m.icons) {
    const r = await request.get(new URL(icon.src, page.url()).toString())
    expect(r.ok(), icon.src).toBe(true)
  }
  await page.evaluate(() => navigator.serviceWorker.ready)
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBeGreaterThan(0)
})

test('funciona offline: ver, criar e editar itens', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload() // agora a página é controlada pelo service worker
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)

  const create = async (title: string) => {
    await page.getByRole('button', { name: 'Novo item' }).click()
    const dlg = page.getByRole('dialog')
    await dlg.getByRole('radio', { name: 'Tarefa' }).click()
    await dlg.getByLabel('Título').fill(title)
    await dlg.getByRole('button', { name: 'Salvar' }).click()
    await expect(dlg).toBeHidden()
  }
  const item = (t: string) => page.getByRole('listitem', { name: t })

  await create('Item online')
  await expect(item('Item online')).toBeVisible()

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Novo item' })).toBeVisible()
  await expect(item('Item online')).toBeVisible()

  await create('Item offline')
  await expect(item('Item offline')).toBeVisible()

  await item('Item online').getByRole('button', { name: 'Item online' }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByLabel('Título').fill('Item editado offline')
  await dlg.getByRole('button', { name: 'Salvar' }).click()
  await expect(dlg).toBeHidden()
  await expect(item('Item editado offline')).toBeVisible()
  // a gravação no IndexedDB é assíncrona em relação à UI: espera concluir antes de recarregar
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<boolean>((resolve) => {
            const open = indexedDB.open('keyval-store')
            open.onerror = () => resolve(false)
            open.onsuccess = () => {
              const get = open.result.transaction('keyval').objectStore('keyval').get('org:items')
              get.onsuccess = () => resolve(JSON.stringify(get.result ?? []).includes('Item editado offline'))
              get.onerror = () => resolve(false)
            }
          }),
      ),
    )
    .toBe(true)

  await page.reload()
  await expect(item('Item editado offline')).toBeVisible()
  await expect(item('Item offline')).toBeVisible()

  await context.setOffline(false)
  await page.reload()
  await expect(item('Item editado offline')).toBeVisible()
})
