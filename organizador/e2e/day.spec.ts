import { expect, test, type Locator, type Page } from '@playwright/test'

async function drag(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!
  const b = (await to.boundingBox())!
  await page.mouse.move(a.x + a.width - 10, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(a.x + a.width - 10, a.y + a.height / 2 + 10, { steps: 5 })
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 15 })
  await page.mouse.up()
  // dnd-kit engole cliques por 50ms após soltar
  await page.waitForTimeout(100)
}

async function create(page: Page, kind: 'Tarefa' | 'Compromisso', title: string, time?: string) {
  await page.getByRole('button', { name: 'Novo item' }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByRole('radio', { name: kind }).click()
  const save = dlg.getByRole('button', { name: 'Salvar' })
  await expect(save).toBeDisabled()
  await dlg.getByLabel('Título').fill(title)
  if (time) await dlg.getByLabel('Horário').fill(time)
  await save.click()
  await expect(dlg).toBeHidden()
}

test('tarefa vai para a caixa de entrada; compromisso fica no dia', async ({ page }) => {
  await page.goto('/')
  const day = page.locator('[data-drop^="day:"]')
  const inbox = page.locator('[data-drop="inbox"]')

  await create(page, 'Tarefa', 'Pagar a conta de luz')
  await expect(day.getByRole('listitem', { name: 'Pagar a conta de luz' })).toBeVisible()

  await drag(page, day.getByRole('listitem', { name: 'Pagar a conta de luz' }), inbox)
  await expect(inbox.getByRole('listitem', { name: 'Pagar a conta de luz' })).toBeVisible()
  await expect(day.getByRole('listitem', { name: 'Pagar a conta de luz' })).toHaveCount(0)

  await create(page, 'Compromisso', 'Dentista', '09:00')
  await drag(page, day.getByRole('listitem', { name: 'Dentista' }), inbox)
  await expect(day.getByRole('listitem', { name: 'Dentista' })).toBeVisible()
  await expect(inbox.getByRole('listitem', { name: 'Dentista' })).toHaveCount(0)

  // persiste após recarregar
  await page.reload()
  await expect(inbox.getByRole('listitem', { name: 'Pagar a conta de luz' })).toBeVisible()
})

test('marcar tarefa não inicia arrasto', async ({ page }) => {
  await page.goto('/')
  await create(page, 'Tarefa', 'Responder e-mail')
  const box = page.getByRole('checkbox', { name: /Responder e-mail/ })
  await box.click()
  await expect(box).toHaveAttribute('aria-checked', 'true')
})

test('capturas claro e escuro', async ({ browser }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    const ctx = await browser.newContext({ viewport: { width: 400, height: 820 }, deviceScaleFactor: 1, colorScheme })
    const page = await ctx.newPage()
    await page.goto('http://localhost:5179/')
    await create(page, 'Compromisso', 'Dentista', '09:00')
    await create(page, 'Compromisso', 'Reunião com a equipe', '14:30')
    await create(page, 'Tarefa', 'Pagar a conta de luz')
    await create(page, 'Tarefa', 'Responder e-mail')
    await page.getByRole('checkbox', { name: /Responder e-mail/ }).click()
    await page.getByRole('button', { name: 'Novo item' }).click()
    await page.getByRole('radio', { name: 'Hábito' }).click()
    await page.getByLabel('Nome').fill('Beber água')
    await page.getByRole('button', { name: 'Salvar' }).click()
    await page.getByRole('checkbox', { name: /Beber água/ }).click()
    await page.getByRole('button', { name: 'Novo item' }).click()
    await page.getByRole('radio', { name: 'Hábito' }).click()
    await page.getByLabel('Nome').fill('Ler 10 minutos')
    await page.getByRole('button', { name: 'Salvar' }).click()
    await page.getByRole('button', { name: 'Novo item' }).click()
    await page.getByLabel('Título').fill('Trocar a lâmpada')
    await page.getByLabel(/Data/).fill('')
    await page.getByRole('button', { name: 'Salvar' }).click()
    if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/day-${colorScheme}.png`, fullPage: true })
    await ctx.close()
  }
})
