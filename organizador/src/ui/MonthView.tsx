import { useContext } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { formatDayLabel, monthGrid, parseISODate, type ISODate } from '../lib/dates'
import type { Item } from '../lib/model'
import { sortDay } from '../lib/order'
import { useStore } from '../store/useStore'
import { DropArea } from './dnd'
import { RowActionsContext } from './ItemRow'

const SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** Item compacto e arrastável da grade do mês. */
function MiniItem({ item }: { item: Item }) {
  const { openItem } = useContext(RowActionsContext)
  const drag = useDraggable({ id: `drag:${item.id}`, data: { item } })
  const label = item.kind === 'appointment' ? `${item.time} ${item.title}` : item.title
  return (
    <button
      ref={drag.setNodeRef}
      type="button"
      className={`e${item.done ? ' done' : ''}${drag.isDragging ? ' ghost' : ''}`}
      data-item-id={item.id}
      {...drag.attributes}
      aria-roledescription="item arrastável"
      aria-label={label}
      {...drag.listeners}
      onClick={() => openItem(item)}
    >
      {label}
    </button>
  )
}

export function MonthView({ date, today, onOpenDay }: { date: ISODate; today: ISODate; onOpenDay: (d: ISODate) => void }) {
  const { items, habits, checks } = useStore()
  const ref = parseISODate(date)
  const month = ref.getMonth()
  const weeks = monthGrid(ref.getFullYear(), month)
  return (
    <div className="month" role="grid" aria-label="Mês">
      <div role="row" className="mrow">
        {SHORT.map((d) => (
          <div key={d} role="columnheader" className="hd">
            {d}
          </div>
        ))}
      </div>
      {weeks.map((w) => (
        <div key={w[0]} role="row" className="mrow">
          {w.map((d) => {
            const dd = parseISODate(d)
            const out = dd.getMonth() !== month
            const day = sortDay(items.filter((i) => i.date === d))
            const done = checks.filter((c) => c.date === d && habits.some((h) => h.id === c.habit_id)).length
            const showPg = habits.length > 0 && d <= today
            const name = `${formatDayLabel(d)} de ${MONTHS[dd.getMonth()]}`
            return (
              <div key={d} role="gridcell" className="mcell">
                <DropArea date={d} className={`mday${out ? ' o' : ''}${d === today ? ' t' : ''}`} label={name}>
                  <button type="button" className="open" aria-label={`Abrir ${name}`} onClick={() => onOpenDay(d)} />
                  <span className="n">{dd.getDate()}</span>
                  {day.slice(0, 3).map((i) => (
                    <MiniItem key={i.id} item={i} />
                  ))}
                  {day.length > 3 && <span className="m">+{day.length - 3}</span>}
                  {showPg && (
                    <span className="pg" aria-label={`Hábitos: ${done} de ${habits.length}`}>
                      <i style={{ width: `${(done / habits.length) * 100}%` }} />
                    </span>
                  )}
                </DropArea>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
