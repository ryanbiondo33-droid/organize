import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { clear } from 'idb-keyval'
import { createStore } from './store'
import type { Item } from '../lib/model'

const item = (o: Partial<Item> = {}): Item => ({
  id: 'a', kind: 'task', title: 'x', date: '2026-12-11', time: null,
  position: 1, done: false, deleted: false, updated_at: 100, ...o,
})

beforeEach(async () => { await clear() })

describe('store', () => {
  it('persiste após recriar o store', async () => {
    const s = createStore()
    await s.load()
    await s.upsertItem(item())
    const s2 = createStore()
    await s2.load()
    expect(s2.getState().items.map((i) => i.id)).toEqual(['a'])
  })

  it('outbox sobrevive a recarga', async () => {
    const s = createStore()
    await s.load()
    await s.upsertItem(item())
    const s2 = createStore()
    await s2.load()
    const box = s2.takeOutbox()
    expect(box).toHaveLength(1)
    expect(box[0].table).toBe('items')
    s2.ackOutbox(box.map((c) => c.id))
    expect(s2.takeOutbox()).toHaveLength(0)
  })

  it('mantém só a última mudança por linha', async () => {
    const s = createStore()
    await s.load()
    await s.upsertItem(item())
    await s.upsertItem(item({ title: 'y', updated_at: 200 }))
    expect(s.takeOutbox()).toHaveLength(1)
  })

  it('applyRemote ignora linha mais antiga que a local', async () => {
    const s = createStore()
    await s.load()
    await s.upsertItem(item({ updated_at: 200 }))
    s.ackOutbox(s.takeOutbox().map((c) => c.id))
    await s.applyRemote([{ id: 'r', table: 'items', row: item({ title: 'velho', updated_at: 100 }), updated_at: 100 }])
    expect(s.getState().items[0].title).toBe('x')
    expect(s.takeOutbox()).toHaveLength(0)
  })

  it('applyRemote aceita linha mais nova', async () => {
    const s = createStore()
    await s.load()
    await s.upsertItem(item())
    await s.applyRemote([{ id: 'r', table: 'items', row: item({ title: 'novo', updated_at: 300 }), updated_at: 300 }])
    expect(s.getState().items[0].title).toBe('novo')
  })

  it('deleteItem é soft e toggleCheck alterna', async () => {
    const s = createStore()
    await s.load()
    await s.upsertItem(item())
    await s.deleteItem('a')
    expect(s.getState().items).toHaveLength(0)
    await s.toggleCheck('h', '2026-12-11')
    expect(s.getState().checks).toHaveLength(1)
    await s.toggleCheck('h', '2026-12-11')
    expect(s.getState().checks).toHaveLength(0)
  })

  it('getState é estável e subscribe notifica', async () => {
    const s = createStore()
    await s.load()
    expect(s.getState()).toBe(s.getState())
    let n = 0
    const un = s.subscribe(() => n++)
    await s.upsertItem(item())
    expect(n).toBe(1)
    un()
  })
})
