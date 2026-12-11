import { get, set } from 'idb-keyval'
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

  function rebuild() {
    snapshot = {
      items: items.filter((i) => !i.deleted),
      habits: habits.filter((h) => !h.deleted),
      checks: checks.filter((c) => !c.deleted),
    }
  }

  async function persist() {
    await Promise.all([
      set('org:items', items),
      set('org:habits', habits),
      set('org:checks', checks),
      set('org:outbox', outbox),
    ])
  }

  async function commit() {
    rebuild()
    listeners.forEach((l) => l())
    await persist()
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
    async load() {
      items = (await get<Item[]>('org:items')) ?? []
      habits = (await get<Habit[]>('org:habits')) ?? []
      checks = (await get<HabitCheck[]>('org:checks')) ?? []
      outbox = (await get<Change[]>('org:outbox')) ?? []
      rebuild()
      listeners.forEach((l) => l())
    },
    getState: () => snapshot,
    subscribe(fn) {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    async upsertItem(i) {
      items = upsert(items, i, (x) => x.id === i.id)
      enqueue('items', i)
      await commit()
    },
    async deleteItem(id) {
      const cur = items.find((x) => x.id === id)
      if (!cur) return
      const next = { ...cur, deleted: true, updated_at: Math.max(Date.now(), cur.updated_at + 1) }
      items = upsert(items, next, (x) => x.id === id)
      enqueue('items', next)
      await commit()
    },
    async upsertHabit(h) {
      habits = upsert(habits, h, (x) => x.id === h.id)
      enqueue('habits', h)
      await commit()
    },
    async toggleCheck(habit_id, date) {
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
      const set_ = new Set(ids)
      outbox = outbox.filter((c) => !set_.has(c.id))
      await persist()
    },
    async applyRemote(changes) {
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
