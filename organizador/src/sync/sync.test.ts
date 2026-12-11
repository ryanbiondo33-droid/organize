import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { clear } from 'idb-keyval'
import { createStore } from '../store/store'
import { startSync } from './sync'
import type { Item } from '../lib/model'

type Row = Record<string, unknown>

function fakeClient(opts: { failUpsert?: boolean; rows?: Record<string, Row[]> } = {}) {
  const upserts: { table: string; rows: Row[]; onConflict?: string }[] = []
  const gts: { table: string; col: string; val: number }[] = []
  const removed: unknown[] = []
  const channelOns: string[] = []
  const state = { failUpsert: !!opts.failUpsert, rows: opts.rows ?? {} }
  const client = {
    from(table: string) {
      return {
        upsert: async (rows: Row[], o?: { onConflict?: string }) => {
          if (state.failUpsert) return { error: new Error('network') }
          upserts.push({ table, rows, onConflict: o?.onConflict })
          return { error: null }
        },
        select: () => ({
          gt: (col: string, val: number) => {
            gts.push({ table, col, val })
            const rows = (state.rows[table] ?? [])
              .filter((r) => (r[col] as number) > val)
              .sort((a, b) => (a[col] as number) - (b[col] as number))
            return {
              order: () => ({
                limit: async (n: number) => ({ data: rows.slice(0, n), error: null }),
              }),
            }
          },
        }),
      }
    },
    channel: () => {
      const ch = {
        on: (_t: string, f: { table: string }) => (channelOns.push(f.table), ch),
        subscribe: () => ch,
      }
      return ch
    },
    removeChannel: async (ch: unknown) => void removed.push(ch),
  }
  return { client: client as unknown as SupabaseClient, upserts, gts, removed, channelOns, state }
}

const item = (id: string, updated_at = 1000): Item => ({
  id, kind: 'task', title: id, date: null, time: null, position: 1, done: false, deleted: false, updated_at,
})

const flush = () => new Promise((r) => setTimeout(r, 20))

beforeEach(async () => {
  await clear()
  const mem = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
  })
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }))
})

describe('startSync', () => {
  it('envia outbox e confirma', async () => {
    const store = createStore()
    await store.load()
    await store.upsertItem(item('a'))
    await store.toggleCheck('h1', '2026-01-01')
    const f = fakeClient()
    const stop = startSync(store, f.client)
    await flush()
    stop()
    expect(f.upserts.map((u) => u.table).sort()).toEqual(['habit_checks', 'items'])
    expect(f.upserts.find((u) => u.table === 'items')!.onConflict).toBe('id')
    expect(f.upserts.find((u) => u.table === 'habit_checks')!.onConflict).toBe('habit_id,date')
    expect(store.takeOutbox()).toEqual([])
  })

  it('falha de rede mantém outbox', async () => {
    const store = createStore()
    await store.load()
    await store.upsertItem(item('b'))
    const f = fakeClient({ failUpsert: true })
    const stop = startSync(store, f.client)
    await flush()
    stop()
    expect(store.takeOutbox()).toHaveLength(1)
  })

  it('pull aplica via applyRemote', async () => {
    const store = createStore()
    await store.load()
    const f = fakeClient({ rows: { items: [{ ...item('r', 5000), user_id: 'u1', synced_at: 7 }] } })
    const stop = startSync(store, f.client)
    await flush()
    stop()
    expect(store.getState().items).toEqual([item('r', 5000)])
    expect(JSON.parse(localStorage.getItem('org:lastPulled')!).items).toBe(7)
    expect(f.gts.find((g) => g.table === 'items')!.val).toBe(0)
  })

  it('cursor por synced_at: linha com updated_at antigo mas synced_at novo é aplicada', async () => {
    const store = createStore()
    await store.load()
    await store.upsertItem(item('old', 3000))
    await store.ackOutbox(store.takeOutbox().map((c) => c.id))
    localStorage.setItem('org:lastPulled', JSON.stringify({ items: 5000 }))
    const f = fakeClient({ rows: { items: [{ ...item('old', 4000), title: 'novo', synced_at: 5001 }] } })
    const stop = startSync(store, f.client)
    await flush()
    stop()
    expect(f.gts.find((g) => g.table === 'items')!.val).toBe(4950)
    const got = store.getState().items.find((i) => i.id === 'old')!
    expect(got.title).toBe('novo')
    expect('synced_at' in got).toBe(false)
    expect(JSON.parse(localStorage.getItem('org:lastPulled')!).items).toBe(5001)
  })

  it('pagina o pull até uma página curta', async () => {
    const store = createStore()
    await store.load()
    const rows = Array.from({ length: 1200 }, (_, i) => ({ ...item(`p${i}`, 10), synced_at: i + 1 }))
    const f = fakeClient({ rows: { items: rows } })
    const stop = startSync(store, f.client)
    await flush()
    await flush()
    stop()
    expect(store.getState().items).toHaveLength(1200)
    expect(f.gts.filter((g) => g.table === 'items').map((g) => g.val)).toEqual([0, 500, 1000])
    expect(JSON.parse(localStorage.getItem('org:lastPulled')!).items).toBe(1200)
  })

  it('não roda duas sincronizações ao mesmo tempo', async () => {
    const store = createStore()
    await store.load()
    const f = fakeClient()
    const spy = vi.spyOn(store, 'takeOutbox')
    const stop = startSync(store, f.client)
    window.dispatchEvent(new Event('online'))
    window.dispatchEvent(new Event('focus'))
    await flush()
    stop()
    // runs are serialized: never overlapping, so each pull starts after previous finished
    expect(spy.mock.calls.length).toBe(2)
  })

  it('stop remove canal e listeners', async () => {
    const store = createStore()
    await store.load()
    const f = fakeClient()
    const stop = startSync(store, f.client)
    expect(f.channelOns.sort()).toEqual(['habit_checks', 'habits', 'items'])
    await flush()
    stop()
    expect(f.removed).toHaveLength(1)
    const n = f.gts.length
    window.dispatchEvent(new Event('online'))
    await flush()
    expect(f.gts.length).toBe(n)
  })

  it('edição local dispara push após ~1 s (debounce)', async () => {
    const store = createStore()
    await store.load()
    const f = fakeClient()
    const stop = startSync(store, f.client)
    await flush()
    expect(f.upserts).toHaveLength(0)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      await store.upsertItem(item('edit'))
      await vi.advanceTimersByTimeAsync(900)
      expect(f.upserts).toHaveLength(0)
      await vi.advanceTimersByTimeAsync(200)
    } finally {
      vi.useRealTimers()
    }
    await flush()
    expect(f.upserts.map((u) => u.table)).toEqual(['items'])
    stop()
  })

  it('visibilitychange para hidden dispara sync e stop remove o listener', async () => {
    const store = createStore()
    await store.load()
    const f = fakeClient()
    const stop = startSync(store, f.client)
    await flush()
    await store.upsertItem(item('v'))
    const doc = document as unknown as { visibilityState: string }
    doc.visibilityState = 'hidden'
    document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(f.upserts).toHaveLength(1)
    stop()
    await store.upsertItem(item('w'))
    document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(f.upserts).toHaveLength(1)
  })
})
