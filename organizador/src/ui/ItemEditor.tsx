import { createContext, useEffect, useRef, useState, type FormEvent } from 'react'
import type { ISODate } from '../lib/dates'
import type { Habit, Item } from '../lib/model'
import { positionBetween, sortDay } from '../lib/order'
import { store } from '../store/useStore'

export type HabitActions = { openHabit: (h: Habit) => void }
export const HabitActionsContext = createContext<HabitActions>({ openHabit: () => {} })

type Kind = 'task' | 'appointment' | 'habit'
export type EditTarget =
  | { mode: 'new'; date: ISODate }
  | { mode: 'item'; item: Item }
  | { mode: 'habit'; habit: Habit }

const KINDS: [Kind, string][] = [
  ['task', 'Tarefa'],
  ['appointment', 'Compromisso'],
  ['habit', 'Hábito'],
]

function lastTaskPosition(date: ISODate | null, except?: string) {
  const tasks = sortDay(store.getState().items.filter((i) => i.kind === 'task' && i.date === date && i.id !== except))
  return tasks[tasks.length - 1]?.position
}

const fail = () => {}

export function ItemEditor({ target, onClose }: { target: EditTarget; onClose: () => void }) {
  const editing = target.mode !== 'new'
  const initKind: Kind = target.mode === 'habit' ? 'habit' : target.mode === 'item' ? target.item.kind : 'task'
  const [kind, setKind] = useState<Kind>(initKind)
  const [title, setTitle] = useState(
    target.mode === 'habit' ? target.habit.name : target.mode === 'item' ? target.item.title : '',
  )
  const [date, setDate] = useState<string>(
    target.mode === 'new' ? target.date : target.mode === 'item' ? (target.item.date ?? '') : '',
  )
  const [time, setTime] = useState(target.mode === 'item' ? (target.item.time ?? '') : '')
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    titleRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const name = title.trim()
  const valid = name !== '' && (kind !== 'appointment' || (date !== '' && time !== ''))

  function save(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    const now = Date.now()
    if (kind === 'habit') {
      if (target.mode === 'habit') {
        void store.upsertHabit({ ...target.habit, name, updated_at: now }).catch(fail)
      } else {
        const hs = store.getState().habits
        const last = Math.max(...hs.map((h) => h.position))
        void store
          .upsertHabit({
            id: crypto.randomUUID(),
            name,
            position: positionBetween(hs.length ? last : undefined, undefined),
            deleted: false,
            updated_at: now,
          })
          .catch(fail)
      }
      onClose()
      return
    }
    const prev = target.mode === 'item' ? target.item : null
    const d: ISODate | null = date === '' ? null : date
    const keepPos = prev && prev.kind === kind && prev.date === d
    const item: Item = {
      id: prev?.id ?? crypto.randomUUID(),
      kind,
      title: name,
      date: d,
      time: kind === 'appointment' ? time : null,
      position: keepPos ? prev.position : positionBetween(lastTaskPosition(d, prev?.id), undefined),
      done: kind === 'task' ? (prev?.done ?? false) : false,
      deleted: false,
      updated_at: now,
    }
    void store.upsertItem(item).catch(fail)
    onClose()
  }

  function remove() {
    if (target.mode === 'item') void store.deleteItem(target.item.id).catch(fail)
    if (target.mode === 'habit')
      void store.upsertHabit({ ...target.habit, deleted: true, updated_at: Date.now() }).catch(fail)
    onClose()
  }

  const kinds = target.mode === 'new' ? KINDS : target.mode === 'habit' ? KINDS.slice(2) : KINDS.slice(0, 2)
  const heading = editing ? 'Editar' : 'Novo item'

  return (
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="sheet" role="dialog" aria-modal="true" aria-labelledby="editor-h" onSubmit={save}>
        <h2 id="editor-h">{heading}</h2>
        {kinds.length > 1 && (
          <div className="seg" role="radiogroup" aria-label="Tipo">
            {kinds.map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                className={kind === k ? 'on' : ''}
                onClick={() => setKind(k)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <label className="field">
          <span>{kind === 'habit' ? 'Nome' : 'Título'}</span>
          <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} autoComplete="off" />
        </label>
        {kind !== 'habit' && (
          <div className="row2">
            <label className="field">
              <span>Data{kind === 'task' ? ' (opcional)' : ''}</span>
              <input type="date" value={date} required={kind === 'appointment'} onChange={(e) => setDate(e.target.value)} />
            </label>
            {kind === 'appointment' && (
              <label className="field">
                <span>Horário</span>
                <input type="time" value={time} required onChange={(e) => setTime(e.target.value)} />
              </label>
            )}
          </div>
        )}
        {kind === 'task' && date === '' && <p className="hint">Sem data, a tarefa vai para a caixa de entrada.</p>}
        <div className="actions">
          {editing && (
            <button type="button" className="danger" onClick={remove}>
              Excluir
            </button>
          )}
          <span className="grow" />
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="primary" disabled={!valid}>
            Salvar
          </button>
        </div>
      </form>
    </div>
  )
}
