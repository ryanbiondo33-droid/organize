import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { addDays, parseISODate, toISODate, weekDays, type ISODate } from '../lib/dates'
import type { Habit, Item } from '../lib/model'
import { store } from '../store/useStore'
import { supabase } from '../sync/supabase'
import { startSync } from '../sync/sync'
import { DayView } from './DayView'
import { DndProvider } from './dnd'
import { Inbox } from './Inbox'
import { HabitActionsContext, ItemEditor, type EditTarget } from './ItemEditor'
import { RowActionsContext } from './ItemRow'
import { Login } from './Login'
import { MonthView } from './MonthView'
import { WeekView } from './WeekView'

type View = 'day' | 'week' | 'month'
type Theme = 'auto' | 'light' | 'dark'
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const PREV: Record<View, string> = { day: 'Dia anterior', week: 'Semana anterior', month: 'Mês anterior' }
const NEXT: Record<View, string> = { day: 'Próximo dia', week: 'Próxima semana', month: 'Próximo mês' }

function addMonths(s: ISODate, n: number): ISODate {
  const d = parseISODate(s)
  return toISODate(new Date(d.getFullYear(), d.getMonth() + n, 1))
}

function title(view: View, date: ISODate): string {
  const d = parseISODate(date)
  if (view === 'month') return `${MONTHS[d.getMonth()][0].toUpperCase()}${MONTHS[d.getMonth()].slice(1)} ${d.getFullYear()}`
  const w = weekDays(date)
  const a = parseISODate(w[0])
  const b = parseISODate(w[6])
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()} a ${b.getDate()} de ${MONTHS[b.getMonth()]}`
    : `${a.getDate()} de ${MONTHS[a.getMonth()]} a ${b.getDate()} de ${MONTHS[b.getMonth()]}`
}

const VIEWS: [View, string][] = [
  ['day', 'Dia'],
  ['week', 'Semana'],
  ['month', 'Mês'],
]

function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const t = localStorage.getItem('org:theme')
    return t === 'light' || t === 'dark' ? t : 'auto'
  })
  useEffect(() => {
    const html = document.documentElement
    if (theme === 'auto') {
      html.removeAttribute('data-theme')
      localStorage.removeItem('org:theme')
    } else {
      html.setAttribute('data-theme', theme)
      localStorage.setItem('org:theme', theme)
    }
  }, [theme])
  return [theme, setTheme] as const
}

function ThemePicker({ theme, setTheme }: { theme: Theme; setTheme: (t: Theme) => void }) {
  return (
    <label className="theme">
      <span className="sr">Tema</span>
      <select value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>
        <option value="auto">Automático</option>
        <option value="light">Claro</option>
        <option value="dark">Escuro</option>
      </select>
    </label>
  )
}

function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session), () => setSession(null))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  const userId = session?.user.id
  useEffect(() => {
    if (!supabase || !userId) return
    return startSync(store, supabase)
  }, [userId])
  return session
}

export default function App() {
  const [theme, setTheme] = useTheme()
  const session = useSession()
  const today = toISODate(new Date())
  const [view, setView] = useState<View>('day')
  const [date, setDate] = useState<ISODate>(today)
  const [editing, setEditing] = useState<EditTarget | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    store.load().catch(() => setError(true))
    return store.onError(() => setError(true))
  }, [])
  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(false), 5000)
    return () => clearTimeout(t)
  }, [error])

  const step = (n: number) => (view === 'day' ? addDays(date, n) : view === 'week' ? addDays(date, 7 * n) : addMonths(date, n))
  const close = useCallback(() => setEditing(null), [])
  const rowActions = useMemo(() => ({ openItem: (item: Item) => setEditing({ mode: 'item', item }) }), [])
  const habitActions = useMemo(() => ({ openHabit: (habit: Habit) => setEditing({ mode: 'habit', habit }) }), [])

  if (supabase && session === undefined) return null
  if (supabase && !session)
    return (
      <div className="app login-page">
        <header className="top">
          <span className="brand">Organizador</span>
          <ThemePicker theme={theme} setTheme={setTheme} />
        </header>
        <Login client={supabase} />
      </div>
    )

  return (
    <RowActionsContext.Provider value={rowActions}>
      <HabitActionsContext.Provider value={habitActions}>
        <div className={view === 'day' ? 'app' : 'app wide'}>
          <header className="top">
            <nav className="tabs" aria-label="Visão">
              {VIEWS.map(([v, label]) => (
                <button key={v} type="button" className={view === v ? 'on' : ''} aria-current={view === v ? 'page' : undefined} onClick={() => setView(v)}>
                  {label}
                </button>
              ))}
            </nav>
            <span className="grow" />
            {view !== 'day' && <h1 className="ptitle">{title(view, date)}</h1>}
            <div className="nav">
              {date !== today && (
                <button type="button" className="today" onClick={() => setDate(today)}>
                  Hoje
                </button>
              )}
              <button type="button" className="arr" aria-label={PREV[view]} onClick={() => setDate(step(-1))}>
                ‹
              </button>
              <button type="button" className="arr" aria-label={NEXT[view]} onClick={() => setDate(step(1))}>
                ›
              </button>
            </div>
            <details className="menu">
              <summary aria-label="Menu">⋯</summary>
              <div className="menu-pop">
                <ThemePicker theme={theme} setTheme={setTheme} />
                {supabase && session && (
                  <button type="button" onClick={() => void supabase?.auth.signOut()}>
                    Sair
                  </button>
                )}
              </div>
            </details>
          </header>
          <main>
            <DndProvider>
              {view === 'day' ? (
                <div className="day-layout">
                  <DayView date={date} />
                  <Inbox />
                </div>
              ) : view === 'week' ? (
                <WeekView date={date} today={today} />
              ) : (
                <MonthView
                  date={date}
                  today={today}
                  onOpenDay={(d) => {
                    setDate(d)
                    setView('day')
                  }}
                />
              )}
            </DndProvider>
          </main>
          <button type="button" className="fab" aria-label="Novo item" onClick={() => setEditing({ mode: 'new', date })}>
            +
          </button>
          {editing && <ItemEditor key={JSON.stringify(editing)} target={editing} onClose={close} />}
          {error && (
            <p className="toast" role="status">
              Não foi possível salvar no aparelho.
            </p>
          )}
        </div>
      </HabitActionsContext.Provider>
    </RowActionsContext.Provider>
  )
}
