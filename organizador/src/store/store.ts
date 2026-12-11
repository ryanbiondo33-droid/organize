import { getMany, setMany } from 'idb-keyval'
import type { Habit, HabitCheck, Item } from '../lib/model'
import type { ISODate } from '../lib/dates'

export type Change = {
  id: string
  table: 'items' | 'habits' | 'habit_checks'
  row: object
  updated_at: number
}

export type State = { items: Item[]; habits: Habit[]; checks: HabitCheck[] }

export type Store = {
  load(): Promise<void>
  getState(): State
  subscribe(fn: () => void): () => void
  onError(fn: (e: unknown) => void): () => void
  upsertItem(i: Item): Promise<void>
  deleteItem(id: string): Promise<void>
  upsertHabit(h: Habit): Promise<void>
  toggleCheck(habit_id: string, date: ISODate): Promise<void>
  takeOutbox(): Change[]
  ackOutbox(ids: string[]): Promise<void>
  applyRemote(changes: Change[]): Promise<void>
}

const checkKey = (c: { habit_id: string; date: string }) => `${c.habit_id}|${c.date}`

function rowKey(table: Change['table'], row: object): string {
  const r = row as Record<string, string>
  return table === 'habit_checks' ? checkKey(r as { habit_id: string; date: string }) : r.id
}

export function createStore(): Store {
  let items: Item[] = []
  let habits: Habit[] = []
  let checks: HabitCheck[] = []
  let outbox: Change[] = []
  let snapshot: State = { items: [], habits: [], checks: [] }
  const listeners = new Set<() => void>()
  const errorHandlers = new Set<(e: unknown) => void>()
  let loading: Promise<void> | null = null

  function rebuild() {
    snapshot = {
      items: items.filter((i) => !i.deleted),
      habits: habits.filter((h) => !h.deleted),
      checks: checks.filter((c) => !c.deleted),
    }
  }

  async function persist() {
    try {
      await setMany([
        ['org:items', items],
        ['org:habits', habits],
        ['org:checks', checks],
        ['org:outbox', outbox],
      ])
    } catch (e) {
      if (errorHandlers.size === 0) console.error(e)
      errorHandlers.forEach((h) => h(e))
    }
  }

  async function commit() {
    rebuild()
    listeners.forEach((l) => l())
    await persist()
  }

  function ready(): Promise<void> {
    return (loading ??= doLoad().catch((e) => {
      loading = null
      throw e
    }))
  }

  async function doLoad() {
    const [i, h, c, o] = await getMany<unknown>(['org:items', 'org:habits', 'org:checks', 'org:outbox'])
    items = (i as Item[]) ?? []
    habits = (h as Habit[]) ?? []
    checks = (c as HabitCheck[]) ?? []
    outbox = (o as Change[]) ?? []
    rebuild()
    listeners.forEach((l) => l())
  }

  function enqueue(table: Change['table'], row: { updated_at: number }) {
    const key = rowKey(table, row)
    outbox = outbox.filter((c) => !(c.table === table && rowKey(c.table, c.row) === key))
    outbox.push({ id: crypto.randomUUID(), table, row: { ...row }, updated_at: row.updated_at })
  }

  function upsert<T extends object>(list: T[], row: T, same: (a: T) => boolean): T[] {
    const idx = list.findIndex(same)
    if (idx === -1) return [...list, row]
    const next = list.slice()
    next[idx] = row
    return next
  }

  return {
    load: ready,
    getState: () => snapshot,
    onError(fn) {
      errorHandlers.add(fn)
      return () => {
        errorHandlers.delete(fn)
      }
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    async upsertItem(i) {
      await ready()
      const cur = items.find((x) => x.id === i.id)
      const next = cur ? { ...i, updated_at: Math.max(i.updated_at, cur.updated_at + 1) } : i
      items = upsert(items, next, (x) => x.id === i.id)
      enqueue('items', next)
      await commit()
    },
    async deleteItem(id) {
      await ready()
      const cur = items.find((x) => x.id === id)
      if (!cur) return
      const next = { ...cur, deleted: true, updated_at: Math.max(Date.now(), cur.updated_at + 1) }
      items = upsert(items, next, (x) => x.id === id)
      enqueue('items', next)
      await commit()
    },
    async upsertHabit(h) {
      await ready()
      const cur = habits.find((x) => x.id === h.id)
      const next = cur ? { ...h, updated_at: Math.max(h.updated_at, cur.updated_at + 1) } : h
      habits = upsert(habits, next, (x) => x.id === h.id)
      enqueue('habits', next)
      await commit()
    },
    async toggleCheck(habit_id, date) {
      await ready()
      const cur = checks.find((c) => c.habit_id === habit_id && c.date === date)
      const now = Date.now()
      const next: HabitCheck = cur
        ? { ...cur, deleted: !cur.deleted, updated_at: Math.max(now, cur.updated_at + 1) }
        : { habit_id, date, deleted: false, updated_at: now }
      checks = upsert(checks, next, (c) => c.habit_id === habit_id && c.date === date)
      enqueue('habit_checks', next)
      await commit()
    },
    takeOutbox: () => outbox.slice(),
    async ackOutbox(ids) {
      await ready()
      const set_ = new Set(ids)
      outbox = outbox.filter((c) => !set_.has(c.id))
      await persist()
    },
    async applyRemote(changes) {
      await ready()
      let changed = false
      for (const ch of changes) {
        const key = rowKey(ch.table, ch.row)
        const row = ch.row as { updated_at: number }
        if (ch.table === 'items') {
          const cur = items.find((x) => x.id === key)
          if (!cur || row.updated_at > cur.updated_at) {
            items = upsert(items, ch.row as Item, (x) => x.id === key)
            changed = true
          }
        } else if (ch.table === 'habits') {
          const cur = habits.find((x) => x.id === key)
          if (!cur || row.updated_at > cur.updated_at) {
            habits = upsert(habits, ch.row as Habit, (x) => x.id === key)
            changed = true
          }
        } else {
          const cur = checks.find((x) => checkKey(x) === key)
          if (!cur || row.updated_at > cur.updated_at) {
            checks = upsert(checks, ch.row as HabitCheck, (x) => checkKey(x) === key)
            changed = true
          }
        }
      }
      if (changed) await commit()
    },
  }
}
