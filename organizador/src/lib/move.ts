import type { ISODate } from './dates'
import type { Item } from './model'
import { positionBetween } from './order'

export function moveItem(
  item: Item,
  target: { date: ISODate | null; before?: number; after?: number },
  now: number,
): Item | null {
  if (item.kind === 'appointment') {
    if (target.date === null || target.date === item.date) return null
    return { ...item, date: target.date, updated_at: now }
  }
  const hasNeighbors = target.before !== undefined || target.after !== undefined
  const position =
    target.date === null && !hasNeighbors
      ? item.position
      : positionBetween(target.before, target.after)
  if (target.date === item.date && position === item.position) return null
  return { ...item, date: target.date, position, updated_at: now }
}
