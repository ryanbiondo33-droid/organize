import type { ISODate } from '../lib/dates'
import { formatDayLabel, parseISODate } from '../lib/dates'
import { sortDay } from '../lib/order'
import { useStore } from '../store/useStore'
import { DropArea, ItemRow } from './dnd'
import { HabitList } from './HabitList'

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export function DayView({ date }: { date: ISODate }) {
  const { items } = useStore()
  const day = sortDay(items.filter((i) => i.date === date))
  const appts = day.filter((i) => i.kind === 'appointment')
  const tasks = day.filter((i) => i.kind === 'task')
  const d = parseISODate(date)
  const weekday = formatDayLabel(date).split(',')[0]

  return (
    <DropArea date={date} className="day" label={formatDayLabel(date)}>
      <h1 className="date" aria-label={`${formatDayLabel(date)} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`}>
        <span className="num">{d.getDate()}</span>
        <span className="wk">
          {weekday}
          <small>
            {MONTHS[d.getMonth()]} {d.getFullYear()}
          </small>
        </span>
      </h1>
      <h2 className="lbl">Compromissos</h2>
      <div role="list" aria-label="Compromissos">
        {appts.map((i) => (
          <ItemRow key={i.id} item={i} />
        ))}
        {appts.length === 0 && <p className="empty">Nada marcado.</p>}
      </div>
      <h2 className="lbl">Tarefas</h2>
      <div role="list" aria-label="Tarefas">
        {tasks.map((i) => (
          <ItemRow key={i.id} item={i} />
        ))}
        {tasks.length === 0 && <p className="empty">Nenhuma tarefa.</p>}
      </div>
      <HabitList date={date} />
    </DropArea>
  )
}
