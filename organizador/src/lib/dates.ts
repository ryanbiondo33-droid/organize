export type ISODate = string

const pad = (n: number) => String(n).padStart(2, '0')

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseISODate(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = parseISODate(s)
  return toISODate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))
}

export function weekDays(s: ISODate): ISODate[] {
  const start = addDays(s, -parseISODate(s).getDay())
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function monthGrid(year: number, month0: number): ISODate[][] {
  const first = new Date(year, month0, 1)
  const last = new Date(year, month0 + 1, 0)
  const start = addDays(toISODate(first), -first.getDay())
  const weeks = Math.ceil((first.getDay() + last.getDate()) / 7)
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i)),
  )
}

export function formatDayLabel(s: ISODate): string {
  const d = parseISODate(s)
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()}`
}
