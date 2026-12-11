# Organizador — Etapa 1 (visões, arrastar e sincronização) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PWA instalável com visões Dia/Semana/Mês, compromissos, tarefas e hábitos diários, tudo arrastável, sincronizado entre aparelhos e funcionando offline.

**Architecture:** React SPA. Lógica pura (datas, ordenação, mover) em `src/lib`, testada com Vitest. Um store local (IndexedDB) é a fonte da UI; um módulo de sync envia uma fila de alterações ao Supabase e puxa as remotas, com "última edição vence" por `updated_at`. dnd-kit cuida do arrastar com mouse e toque.

**Tech Stack:** Vite, React 18, TypeScript, Vitest, @dnd-kit/core + @dnd-kit/sortable, idb-keyval, @supabase/supabase-js, vite-plugin-pwa, Playwright (smoke).

**Spec:** `docs/superpowers/specs/2026-12-11-organizador-design.md`

Escopo: esta é a etapa (1) da ordem de construção do spec. Repetição + hábitos com frequência (2) e lembretes (3) terão planos próprios, construídos sobre as interfaces daqui.

## Global Constraints

- Idioma da interface: português do Brasil. Datas no formato "Quinta, 11".
- Fonte: Lexend (Google Fonts). Número do dia: 88px, peso 200 (72px abaixo de 760px).
- Tokens claros: `--bg #ffffff`, `--ink #23262b`, `--mute #8a8f98`, `--line #ececec`, `--soft #f5f6f4`, `--acc #6f9e86`, `--acc2 #e3eee8`.
- Tokens escuros: `--bg #1b1e22`, `--ink #e6e7e3`, `--mute #8d949c`, `--line #2c3136`, `--soft #23272c`, `--acc #8cbca2`, `--acc2 #26332c`.
- Tema: segue `prefers-color-scheme`; escolha manual (Automático/Claro/Escuro) salva em `localStorage` `org:theme` e aplicada como `data-theme` no `<html>`.
- Visual de referência: `mockups/telas-v2.html` (rótulos em sentence case, sem "·", caixas de marcar redondas).
- Semana começa no domingo (calendário brasileiro).
- Datas são strings locais `YYYY-MM-DD`; nunca `toISOString()` nem `new Date('YYYY-MM-DD')`.
- Compromisso sempre tem `time`; arrastar mantém o horário; na visão Dia ordena por horário.
- Tarefa pode ter `date = null` (caixa de entrada); compromisso nunca.
- Hábitos não são arrastáveis entre dias; a lista de hábitos é reordenável.
- Conflito entre aparelhos: vence o maior `updated_at`.
- Visão Mês: no máximo 3 itens por dia + "+N".
- Visão Semana: 7 colunas ≥ 900px; lista vertical por dia abaixo disso.
- Login: link mágico por e-mail (Supabase).

## Review Focus

1. Fuso horário: um item de "2026-12-11" aparece no dia 11 em qualquer fuso, inclusive UTC-3 perto da meia-noite. → teste em Task 1.
2. Soltar um item no mesmo lugar não altera nada nem gera envio ao servidor. → teste em Task 2.
3. Arrastar um compromisso para a caixa de entrada é recusado (ele volta). → teste em Task 2.
4. Editar offline, recarregar a página: a edição continua lá e é enviada ao voltar a conexão. → teste em Task 3.
5. Fevereiro de ano bissexto e meses que ocupam 6 semanas na grade. → teste em Task 1.

---

### Task 0: Esboços de Semana, Mês e celular (aprovação) — FEITA

- [x] **Step 1:** Publicar um artifact com: Semana (computador, 7 colunas), Semana (celular, lista), Mês (grade com "+N"), Dia no celular com a caixa de entrada — tudo no estilo A.
- [x] **Step 2:** Pedir aprovação. Ajustar até aprovar. Registrar decisões novas no spec.

### Task 1: Projeto e utilitários de datas

**Files:**
- Create: `organizador/` (Vite react-ts), `organizador/src/lib/dates.ts`
- Test: `organizador/src/lib/dates.test.ts`

**Interfaces:**
- Produces: `type ISODate = string`; `toISODate(d: Date): ISODate`; `parseISODate(s: ISODate): Date` (meia-noite local); `addDays(s: ISODate, n: number): ISODate`; `weekDays(s: ISODate): ISODate[]` (7, domingo primeiro); `monthGrid(year: number, month0: number): ISODate[][]` (semanas de 7, começando no domingo, cobrindo o mês todo); `formatDayLabel(s: ISODate): string` ("Quinta, 11").

- [ ] **Step 1:** `npm create vite@latest organizador -- --template react-ts`, instalar vitest, `git init`.
- [ ] **Step 2: Testes que falham**

```ts
test('toISODate usa data local', () => { expect(toISODate(new Date(2026,11,11,23,30))).toBe('2026-12-11') })
test('weekDays começa no domingo', () => { expect(weekDays('2026-12-11')).toEqual(['2026-12-06','2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12']) })
test('fevereiro bissexto', () => { expect(monthGrid(2028,1).flat()).toContain('2028-02-29') })
test('mês de 6 semanas', () => { expect(monthGrid(2026,7).length).toBe(6) }) // agosto 2026
test('addDays atravessa mês', () => { expect(addDays('2026-12-31',1)).toBe('2027-01-01') })
test('rótulo', () => { expect(formatDayLabel('2026-12-11')).toBe('Sexta, 11') })
```
- [ ] **Step 3:** `TZ=America/Sao_Paulo npx vitest run src/lib` → FAIL.
- [ ] **Step 4:** Implementar `dates.ts` só com construtores locais `new Date(y, m, d)`.
- [ ] **Step 5:** Rodar com `TZ=America/Sao_Paulo` e `TZ=UTC` → PASS nos dois.
- [ ] **Step 6:** Commit `feat: utilitários de datas`.

### Task 2: Modelo, ordenação e mover

**Files:**
- Create: `src/lib/model.ts`, `src/lib/order.ts`, `src/lib/move.ts`
- Test: `src/lib/order.test.ts`, `src/lib/move.test.ts`

**Interfaces:**
- Consumes: `ISODate`.
- Produces:
  - `type Item = { id: string; kind: 'appointment' | 'task'; title: string; date: ISODate | null; time: string | null /* "HH:MM" */; position: number; done: boolean; updated_at: number }`
  - `type Habit = { id: string; name: string; position: number; updated_at: number }`; `type HabitCheck = { habit_id: string; date: ISODate; updated_at: number; deleted: boolean }`
  - `sortDay(items: Item[]): Item[]` — compromissos por `time`, depois tarefas por `position`.
  - `positionBetween(before?: number, after?: number): number`
  - `moveItem(item: Item, target: { date: ISODate | null; before?: number; after?: number }, now: number): Item | null` — retorna `null` se nada muda ou se for proibido.

- [ ] **Step 1: Testes que falham**

```ts
test('sortDay', () => /* appt 14:30, task pos1, appt 09:00 */ expect(ids(sortDay(xs))).toEqual(['a09','a14','t1']))
test('positionBetween', () => { expect(positionBetween(1,2)).toBe(1.5); expect(positionBetween(undefined,1)).toBe(0); expect(positionBetween(3)).toBe(4) })
test('compromisso mantém horário', () => { expect(moveItem(appt0930,{date:'2026-12-12'},5)!.time).toBe('09:30') })
test('compromisso não vai para caixa de entrada', () => { expect(moveItem(appt0930,{date:null},5)).toBeNull() })
test('soltar no mesmo lugar é null', () => { expect(moveItem(task,{date:task.date,before:task.position-1,after:task.position+1},5)).toBeNull() })
test('tarefa vai para caixa de entrada', () => { expect(moveItem(task,{date:null},5)).toMatchObject({date:null,updated_at:5}) })
```
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar. **Step 4:** Rodar → PASS. **Step 5:** Commit `feat: modelo, ordenação e mover`.

### Task 3: Store local com fila offline

**Files:**
- Create: `src/store/store.ts`
- Test: `src/store/store.test.ts` (com `fake-indexeddb`)

**Interfaces:**
- Consumes: `Item`, `Habit`, `HabitCheck`.
- Produces: `createStore(): Store` com `load(): Promise<void>`, `getState(): { items: Item[]; habits: Habit[]; checks: HabitCheck[] }`, `subscribe(fn): () => void`, `upsertItem(i: Item)`, `deleteItem(id: string)`, `upsertHabit(h)`, `toggleCheck(habit_id, date)`, `takeOutbox(): Change[]`, `ackOutbox(ids: string[])`, `applyRemote(changes: Change[])`. `type Change = { id: string; table: 'items'|'habits'|'habit_checks'; row: object; updated_at: number }`. Hook `useStore()` em `src/store/useStore.ts`.

- [ ] **Step 1: Testes que falham:** `persiste após recriar o store` (upsert, nova instância, `load`, item presente); `outbox sobrevive a recarga`; `applyRemote ignora linha mais antiga que a local`; `applyRemote aceita linha mais nova`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar com idb-keyval (chaves `org:items`, `org:habits`, `org:checks`, `org:outbox`). **Step 4:** PASS. **Step 5:** Commit.

### Task 4: Supabase — esquema, login e sync

**Files:**
- Create: `supabase/migrations/0001_init.sql`, `src/sync/supabase.ts`, `src/sync/sync.ts`, `src/ui/Login.tsx`
- Test: `src/sync/sync.test.ts` (cliente Supabase falso)

**Interfaces:**
- Consumes: `Store`.
- Produces: `startSync(store: Store, client: SupabaseClient): () => void` — envia `takeOutbox()` (upsert), `ackOutbox` em sucesso, puxa linhas com `updated_at > lastPulled` a cada 30 s, no `online` e no foco da janela, e via Realtime.

- [ ] **Step 1:** Migração: tabelas `items`, `habits`, `habit_checks` com as colunas dos tipos + `user_id uuid default auth.uid()`; RLS `user_id = auth.uid()` em tudo; `habit_checks` com PK (`habit_id`,`date`).
- [ ] **Step 2: Testes que falham:** `envia outbox e confirma`; `falha de rede mantém outbox`; `pull aplica via applyRemote`.
- [ ] **Step 3:** FAIL → implementar → PASS.
- [ ] **Step 4:** `Login.tsx`: campo de e-mail, botão "Enviar link de acesso", mensagem "Confira seu e-mail". Variáveis `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- [ ] **Step 5:** Commit.

### Task 5: Visão Dia + caixa de entrada + hábitos

**Files:**
- Create: `src/ui/App.tsx` (abas Dia/Semana/Mês), `src/ui/DayView.tsx`, `src/ui/ItemRow.tsx`, `src/ui/Inbox.tsx`, `src/ui/HabitList.tsx`, `src/ui/ItemEditor.tsx`, `src/ui/dnd.tsx`, `src/styles.css`

**Interfaces:**
- Consumes: `useStore`, `sortDay`, `moveItem`, `formatDayLabel`.
- Produces: `DndProvider` (em `dnd.tsx`) com droppables identificados `day:<ISODate>` e `inbox`; `ItemRow({ item })` reaproveitado nas outras visões.

- [ ] **Step 1:** Montar a visão igual a `mockups/telas-v2.html`, com os tokens e o seletor de tema (Automático/Claro/Escuro) no cabeçalho: título do dia, setas ‹ ›, seções Compromissos / Tarefas / Hábitos, botão "+" que abre `ItemEditor` (tipo, título, data, horário). Título vazio desabilita "Salvar".
- [ ] **Step 2:** dnd-kit com `PointerSensor` (distância 6px) e `TouchSensor` (delay 200ms) para não brigar com a rolagem. Drop chama `moveItem`; resultado `null` = nada acontece.
- [ ] **Step 3:** Smoke Playwright `e2e/day.spec.ts`: criar tarefa, arrastar para a caixa de entrada, ela aparece lá; arrastar compromisso para a caixa, ele permanece no dia.
- [ ] **Step 4:** `npx playwright test --trace off` → PASS. Commit.

### Task 6: Visões Semana e Mês

**Files:**
- Create: `src/ui/WeekView.tsx`, `src/ui/MonthView.tsx`
- Test: `e2e/week-month.spec.ts`

**Interfaces:**
- Consumes: `weekDays`, `monthGrid`, `ItemRow`, `DndProvider`.

- [ ] **Step 1:** Semana: 7 colunas ≥ 900px, lista por dia abaixo; hábitos como bolinhas dos 7 dias.
- [ ] **Step 2:** Mês: grade, até 3 itens + "+N"; tocar no dia abre a visão Dia daquela data.
- [ ] **Step 3:** Smoke: arrastar tarefa de quinta para sábado na Semana; ela aparece no sábado na visão Dia. Dia com 5 itens mostra "+2" no Mês.
- [ ] **Step 4:** PASS. Commit.

### Task 7: PWA e publicação

**Files:**
- Modify: `vite.config.ts` (vite-plugin-pwa, `registerType: 'autoUpdate'`, nome "Organizador", `theme_color: '#ffffff'`, ícones 192/512)

- [ ] **Step 1:** Configurar PWA; `npm run build && npx vite preview`; Lighthouse PWA "installable" verde.
- [ ] **Step 2:** Smoke offline: com o servidor parado (`context.setOffline(true)`), recarregar e ver os itens; editar; voltar online; outbox vazia.
- [ ] **Step 3:** Publicar em hospedagem gratuita (Netlify) com as variáveis do Supabase. Commit.
