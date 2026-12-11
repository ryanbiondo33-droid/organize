import { useContext, type KeyboardEvent, type PointerEvent } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { CSS } from '@dnd-kit/utilities'
import type { ISODate } from '../lib/dates'
import type { Habit } from '../lib/model'
import { positionBetween } from '../lib/order'
import { store, useStore } from '../store/useStore'
import { HabitActionsContext } from './ItemEditor'

const stop = (e: PointerEvent | KeyboardEvent) => e.stopPropagation()

function HabitRow({ habit, checked, date }: { habit: Habit; checked: boolean; date: ISODate }) {
  const { openHabit } = useContext(HabitActionsContext)
  const s = useSortable({ id: habit.id })
  return (
    <div
      ref={s.setNodeRef}
      style={{ transform: CSS.Translate.toString(s.transform), transition: s.transition }}
      className={`it habit${s.isDragging ? ' lifted' : ''}`}
      {...s.attributes}
      role="listitem"
      aria-roledescription="hábito reordenável"
      aria-label={habit.name}
      {...s.listeners}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        aria-label={`${habit.name}: ${checked ? 'feito hoje' : 'não feito'}`}
        className={`dot${checked ? ' f' : ''}`}
        onPointerDown={stop}
        onKeyDown={stop}
        onClick={() => void store.toggleCheck(habit.id, date).catch(() => {})}
      />
      <button type="button" className="title" onKeyDown={stop} onClick={() => openHabit(habit)}>
        {habit.name}
      </button>
    </div>
  )
}

export function HabitList({ date }: { date: ISODate }) {
  const { habits, checks } = useStore()
  const list = habits.slice().sort((a, b) => a.position - b.position)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const from = list.findIndex((h) => h.id === active.id)
    const to = list.findIndex((h) => h.id === over.id)
    const rest = list.filter((h) => h.id !== active.id)
    // índice `to` em `rest` = posição final do item movido
    const before = rest[to - 1]?.position
    const after = rest[to]?.position
    if (from === -1 || to === -1) return
    const h = list[from]
    void store.upsertHabit({ ...h, position: positionBetween(before, after), updated_at: Date.now() }).catch(() => {})
  }

  if (list.length === 0) return null
  return (
    <>
      <h2 className="lbl">Hábitos</h2>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis, restrictToParentElement]}
        onDragEnd={onDragEnd}
      >
        <SortableContext items={list.map((h) => h.id)} strategy={verticalListSortingStrategy}>
          <div role="list" aria-label="Hábitos" className="habits">
            {list.map((h) => (
              <HabitRow
                key={h.id}
                habit={h}
                date={date}
                checked={checks.some((c) => c.habit_id === h.id && c.date === date)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </>
  )
}
