import { describe, expect, test } from 'vitest'
import type { Item } from './model'
import { moveItem } from './move'

const base: Item = {
  id: 'x', kind: 'task', title: 't', date: '2026-12-11', time: null,
  position: 1, done: false, deleted: false, updated_at: 1,
}
const appt0930: Item = { ...base, id: 'a', kind: 'appointment', time: '09:30', position: 0 }
const task: Item = { ...base, id: 't' }

describe('moveItem', () => {
  test('compromisso mantém horário', () => {
    const r = moveItem(appt0930, { date: '2026-12-12' }, 5)!
    expect(r.time).toBe('09:30')
    expect(r.date).toBe('2026-12-12')
    expect(r.position).toBe(0)
    expect(r.updated_at).toBe(5)
  })
  test('compromisso não vai para caixa de entrada', () => {
    expect(moveItem(appt0930, { date: null }, 5)).toBeNull()
  })
  test('compromisso no mesmo dia é null', () => {
    expect(moveItem(appt0930, { date: '2026-12-11' }, 5)).toBeNull()
  })
  test('soltar no mesmo lugar é null', () => {
    expect(moveItem(task, { date: task.date, before: task.position - 1, after: task.position + 1 }, 5)).toBeNull()
  })
  test('tarefa muda de posição no dia', () => {
    expect(moveItem(task, { date: task.date, before: 1, after: 2 }, 5)).toMatchObject({ position: 1.5, updated_at: 5 })
  })
  test('tarefa vai para outro dia', () => {
    expect(moveItem(task, { date: '2026-12-12', before: 4 }, 5)).toMatchObject({ date: '2026-12-12', position: 5 })
  })
  test('tarefa vai para caixa de entrada', () => {
    expect(moveItem(task, { date: null }, 5)).toMatchObject({ date: null, position: 1, updated_at: 5 })
  })
  test('tarefa já na caixa de entrada sem vizinhos é null', () => {
    expect(moveItem({ ...task, date: null }, { date: null }, 5)).toBeNull()
  })
})
