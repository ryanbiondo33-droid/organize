import { formatDayLabel, parseISODate, weekDays, type ISODate } from '../lib/dates'
import { sortDay } from '../lib/order'
import { store, useStore } from '../store/useStore'
import { DropArea, ItemRow } from './dnd'
import { Inbox } from './Inbox'

const SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export function WeekView({ date, today }: { date: ISODate; today: ISODate }) {
  const { items, habits, checks } = useStore()
  const days = weekDays(date)
  const list = habits.slice().sort((a, b) => a.position - b.position)
  return (
    <div className="week-view">
      <div className="week">
        {days.map((d) => {
          const dayItems = sortDay(items.filter((i) => i.date === d))
          const isToday = d === today
          return (
            <DropArea key={d} date={d} className={`col${isToday ? ' is-today' : ''}`} label={formatDayLabel(d)}>
              <h2 className="d">
                {SHORT[parseISODate(d).getDay()]}
                {isToday && <span className="hj" aria-label="hoje" />}
                <strong>{parseISODate(d).getDate()}</strong>
              </h2>
              <div role="list" aria-label={formatDayLabel(d)}>
                {dayItems.map((i) => (
                  <ItemRow key={i.id} item={i} />
                ))}
              </div>
            </DropArea>
          )
        })}
      </div>
      {list.length > 0 && (
        <section aria-label="Hábitos da semana">
          <h2 className="lbl">Hábitos da semana</h2>
          {list.map((h) => (
            <div key={h.id} className="it habit-week">
              <span className="title">{h.name}</span>
              <span className="dots">
                {days.map((d) => {
                  const on = checks.some((c) => c.habit_id === h.id && c.date === d)
                  return (
                    <button
                      key={d}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      aria-label={`${h.name}, ${formatDayLabel(d)}`}
                      className={`dot${on ? ' f' : ''}`}
                      onClick={() => void store.toggleCheck(h.id, d).catch(() => {})}
                    />
                  )
                })}
              </span>
            </div>
          ))}
        </section>
      )}
      <Inbox />
    </div>
  )
}
