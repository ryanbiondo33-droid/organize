import type { Item } from './model'

/** Compromissos por horário, depois tarefas por posição. */
export function sortDay(items: Item[]): Item[] {
  const appts = items.filter((i) => i.kind === 'appointment')
  const tasks = items.filter((i) => i.kind !== 'appointment')
  appts.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))
  tasks.sort((a, b) => a.position - b.position)
  return [...appts, ...tasks]
}

export function positionBetween(before?: number, after?: number): number {
  if (before !== undefined && after !== undefined) return (before + after) / 2
  if (before !== undefined) return before + 1
  if (after !== undefined) return after - 1
  return 0
}
