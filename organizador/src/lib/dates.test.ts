import { test, expect } from 'vitest'
import { toISODate, weekDays, monthGrid, addDays, formatDayLabel } from './dates'

test('toISODate usa data local', () => { expect(toISODate(new Date(2026,11,11,23,30))).toBe('2026-12-11') })
test('weekDays começa no domingo', () => { expect(weekDays('2026-12-11')).toEqual(['2026-12-06','2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12']) })
test('fevereiro bissexto', () => { expect(monthGrid(2028,1).flat()).toContain('2028-02-29') })
test('mês de 6 semanas', () => { expect(monthGrid(2026,7).length).toBe(6) })
test('addDays atravessa mês', () => { expect(addDays('2026-12-31',1)).toBe('2027-01-01') })
test('rótulo', () => { expect(formatDayLabel('2026-12-11')).toBe('Sexta, 11') })
