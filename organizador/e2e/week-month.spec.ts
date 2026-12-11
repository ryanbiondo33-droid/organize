import { expect, test, type Locator, type Page } from '@playwright/test'

const SHOTS = '/tmp/claude-0/s/459218472175/scratchpad'

async function drag(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!
  const b = (await to.boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + 10, { steps: 5 })
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 15 })
  await page.mouse.up()
  await page.waitForTimeout(100)
}

async function create(page: Page, kind: 'Tarefa' | 'Compromisso', title: string, date?: string, time?: string) {
  await page.getByRole('button', { name: 'Novo item' }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByRole('radio', { name: kind }).click()
  await dlg.getByLabel('Título').fill(title)
  if (date !== undefined) await dlg.getByLabel(/Data/).fill(date)
  if (time) await dlg.getByLabel('Horário').fill(time)
  await dlg.getByRole('button', { name: 'Salvar' }).click()
  await expect(dlg).toBeHidden()
}

async function habit(page: Page, name: string) {
  await page.getByRole('button', { name: 'Novo item' }).click()
  await page.getByRole('radio', { name: 'Hábito' }).click()
  await page.getByLabel('Nome').fill(name)
  await page.getByRole('button', { name: 'Salvar' }).click()
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 11, 10, 0))
})

test('arrastar tarefa de quinta para sábado na Semana', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 })
  await page.goto('/')
  await create(page, 'Tarefa', 'Comprar presente', '2026-12-10')
  await page.getByRole('button', { name: 'Semana' }).click()
  await expect(page.getByRole('heading', { name: '6 a 12 de dezembro' })).toBeVisible()
  const qui = page.locator('[data-drop="day:2026-12-10"]')
  const sab = page.locator('[data-drop="day:2026-12-12"]')
  await drag(page, qui.getByRole('listitem', { name: 'Comprar presente' }), sab)
  await expect(sab.getByRole('listitem', { name: 'Comprar presente' })).toBeVisible()
  await expect(qui.getByRole('listitem', { name: 'Comprar presente' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Dia', exact: true }).click()
  await page.getByRole('button', { name: 'Próximo dia' }).click()
  await expect(page.locator('[data-drop="day:2026-12-12"]').getByRole('listitem', { name: 'Comprar presente' })).toBeVisible()

  // ‹ › movem uma semana
  await page.getByRole('button', { name: 'Semana' }).click()
  await page.getByRole('button', { name: 'Próxima semana' }).click()
  await expect(page.getByRole('heading', { name: '13 a 19 de dezembro' })).toBeVisible()
})

test('Semana: bolinhas de hábito marcam o dia certo', async ({ page }) => {
  await page.goto('/')
  await habit(page, 'Beber água')
  await page.getByRole('button', { name: 'Semana' }).click()
  const seg = page.getByRole('checkbox', { name: 'Beber água, Segunda, 7' })
  await seg.click()
  await expect(seg).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('button', { name: 'Dia', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: /Beber água/ })).toHaveAttribute('aria-checked', 'false')
})

test('Mês: dia com 5 itens mostra +2 e tocar abre o Dia', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 })
  await page.goto('/')
  for (const t of ['A', 'B', 'C', 'D', 'E']) await create(page, 'Tarefa', `Tarefa ${t}`, '2026-12-15')
  await page.getByRole('button', { name: 'Mês', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Dezembro 2026' })).toBeVisible()
  const cell = page.locator('[data-drop="day:2026-12-15"]')
  await expect(cell.getByText('+2')).toBeVisible()
  await expect(cell.locator('.e')).toHaveCount(3)

  await page.getByRole('button', { name: 'Abrir Terça, 15 de dezembro' }).click()
  await expect(page.getByRole('heading', { name: /Terça, 15 de dezembro/ })).toBeVisible()

  await page.getByRole('button', { name: 'Mês', exact: true }).click()
  await page.getByRole('button', { name: 'Próximo mês' }).click()
  await expect(page.getByRole('heading', { name: 'Janeiro 2027' })).toBeVisible()
})

test('Mês: arrastar item para outro dia', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 })
  await page.goto('/')
  await create(page, 'Compromisso', 'Dentista', '2026-12-15', '09:00')
  await page.getByRole('button', { name: 'Mês', exact: true }).click()
  await drag(page, page.getByRole('button', { name: '09:00 Dentista' }), page.locator('[data-drop="day:2026-12-17"]'))
  await expect(page.locator('[data-drop="day:2026-12-17"]').getByRole('button', { name: '09:00 Dentista' })).toBeVisible()
})

async function seed(page: Page) {
  await create(page, 'Compromisso', 'Academia', '2026-12-07', '08:00')
  await create(page, 'Tarefa', 'Mercado', '2026-12-07')
  await create(page, 'Compromisso', 'Aula de inglês', '2026-12-10', '19:00')
  await create(page, 'Compromisso', 'Dentista', '2026-12-11', '09:00')
  await create(page, 'Compromisso', 'Reunião', '2026-12-11', '14:30')
  await create(page, 'Tarefa', 'Pagar a luz', '2026-12-11')
  await create(page, 'Tarefa', 'Comprar presente', '2026-12-11')
  await create(page, 'Tarefa', 'Responder e-mail', '2026-12-11')
  await create(page, 'Tarefa', 'Trocar a lâmpada', '')
  await habit(page, 'Beber água')
  await habit(page, 'Ler 10 minutos')
}

test('capturas Semana e Mês', async ({ browser }) => {
  test.setTimeout(90_000)
  const shots: [string, 'light' | 'dark', number, 'Semana' | 'Mês'][] = [
    ['week-light', 'light', 1200, 'Semana'],
    ['week-mobile-dark', 'dark', 390, 'Semana'],
    ['month-dark', 'dark', 1200, 'Mês'],
  ]
  for (const [name, colorScheme, width, view] of shots) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1, colorScheme })
    const page = await ctx.newPage()
    await page.clock.setFixedTime(new Date(2026, 11, 11, 10, 0))
    await page.goto('http://localhost:5179/')
    await seed(page)
    await page.getByRole('button', { name: view, exact: true }).click()
    await expect(page.getByRole('button', { name: view, exact: true })).toHaveAttribute('aria-current', 'page')
    if (view === 'Semana') {
      await page.getByRole('checkbox', { name: 'Beber água, Segunda, 7' }).click()
      await page.getByRole('checkbox', { name: 'Beber água, Quarta, 9' }).click()
      await page.getByRole('checkbox', { name: 'Ler 10 minutos, Quinta, 10' }).click()
    }
    await page.waitForTimeout(400) // transições de cor
    await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })
    await ctx.close()
  }
})
