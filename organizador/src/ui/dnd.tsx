import { useState, type ReactNode } from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import type { ISODate } from '../lib/dates'
import type { Item } from '../lib/model'
import { moveItem } from '../lib/move'
import { sortDay } from '../lib/order'
import { store } from '../store/useStore'
import { RowView } from './ItemRow'

export { ItemRow } from './ItemRow'

type DropData = { type: 'item'; item: Item } | { type: 'container'; date: ISODate | null }

/** Prefere a linha sob o ponteiro; senão o contêiner; teclado usa o centro mais próximo. */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args)
  if (hits.length) {
    const onItem = hits.filter((h) => String(h.id).startsWith('item:'))
    return onItem.length ? onItem : hits
  }
  return closestCenter(args)
}

const tasksOf = (date: ISODate | null, except: string) =>
  sortDay(store.getState().items.filter((i) => i.date === date && i.kind === 'task' && i.id !== except))

/** Calcula destino (data + vizinhos) para soltar `item` sobre `over`. */
export function dropTarget(item: Item, over: DropData) {
  const date = over.type === 'item' ? over.item.date : over.date
  const tasks = tasksOf(date, item.id)
  if (over.type === 'item' && over.item.kind === 'task' && over.item.id !== item.id) {
    const idx = tasks.findIndex((t) => t.id === over.item.id)
    const below = item.date === date && item.position < over.item.position
    return below
      ? { date, before: over.item.position, after: tasks[idx + 1]?.position }
      : { date, before: tasks[idx - 1]?.position, after: over.item.position }
  }
  return { date, before: tasks[tasks.length - 1]?.position, after: undefined }
}

export function DndProvider({ children }: { children: ReactNode }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor),
  )
  const [active, setActive] = useState<Item | null>(null)

  function onDragStart(e: DragStartEvent) {
    setActive((e.active.data.current?.item as Item) ?? null)
  }

  function onDragEnd(e: DragEndEvent) {
    setActive(null)
    const item = e.active.data.current?.item as Item | undefined
    const over = e.over?.data.current as DropData | undefined
    if (!item || !over) return
    if (over.type === 'item' && over.item.id === item.id) return
    const next = moveItem(item, dropTarget(item, over), Date.now())
    if (next) void store.upsertItem(next).catch(() => {})
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActive(null)}
      accessibility={{
        screenReaderInstructions: {
          draggable: 'Para arrastar, aperte espaço. Use as setas para mover e espaço de novo para soltar. Esc cancela.',
        },
      }}
    >
      {children}
      <DragOverlay dropAnimation={null}>
        {active ? (
          <div className={`it drag${active.done ? ' done' : ''}`}>
            <RowView item={active} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

/** Área que recebe itens: `day:<ISODate>` ou `inbox`. */
export function DropArea({
  date,
  className,
  children,
  label,
}: {
  date: ISODate | null
  className?: string
  children: ReactNode
  label: string
}) {
  const id = date === null ? 'inbox' : `day:${date}`
  const { setNodeRef, isOver } = useDroppable({ id, data: { type: 'container', date } })
  return (
    <section
      ref={setNodeRef}
      className={`${className ?? ''}${isOver ? ' is-over' : ''}`}
      aria-label={label}
      data-drop={id}
    >
      {children}
    </section>
  )
}
