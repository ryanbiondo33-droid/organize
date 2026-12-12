import { describe, expect, test } from 'vitest'
import type { Item } from './model'
import { positionBetween, sortDay } from './order'

const mk = (o: Partial<Item>): Item => ({
  id: 'x', kind: 'task', title: 't', date: '2026-12-11', time: null,
  position: 0, done: false, deleted: false, updated_at: 1, ...o,
})
const ids = (xs: Item[]) => xs.map((x) => x.id)

describe('order', () => {
  test('sortDay', () => {
    const xs = [
      mk({ id: 'a14', kind: 'appointment', time: '14:30' }),
      mk({ id: 't1', position: 1 }),
      mk({ id: 'a09', kind: 'appointment', time: '09:00' }),
    ]
    expect(ids(sortDay(xs))).toEqual(['a09', 'a14', 't1'])
  })
  test('positionBetween', () => {
    expect(positionBetween(1, 2)).toBe(1.5)
    expect(positionBetween(undefined, 1)).toBe(0)
    expect(positionBetween(3)).toBe(4)
    expect(positionBetween()).toBe(0)
  })
})
