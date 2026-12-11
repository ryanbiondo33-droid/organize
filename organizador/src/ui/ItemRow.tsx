import { createContext, useContext, type KeyboardEvent, type PointerEvent } from 'react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import type { Item } from '../lib/model'
import { store } from '../store/useStore'

export type RowActions = { openItem: (item: Item) => void }
export const RowActionsContext = createContext<RowActions>({ openItem: () => {} })

const stop = (e: PointerEvent | KeyboardEvent) => e.stopPropagation()

export function toggleDone(item: Item) {
  void store.upsertItem({ ...item, done: !item.done, updated_at: Date.now() }).catch(() => {})
}

/** Conteúdo visual de uma linha (sem arrastar), usado também no overlay. */
export function RowView({ item, onOpen }: { item: Item; onOpen?: () => void }) {
  return (
    <>
      {item.kind === 'appointment' ? (
        <b className="time">{item.time}</b>
      ) : (
        <button
          type="button"
          role="checkbox"
          aria-checked={item.done}
          aria-label={item.done ? `Desmarcar ${item.title}` : `Marcar ${item.title} como feita`}
          className="ck"
          onPointerDown={stop}
          onKeyDown={stop}
          onClick={() => toggleDone(item)}
        />
      )}
      <button type="button" className="title" onKeyDown={stop} onClick={onOpen}>
        {item.title}
      </button>
    </>
  )
}

export function ItemRow({ item }: { item: Item }) {
  const { openItem } = useContext(RowActionsContext)
  const drag = useDraggable({ id: `drag:${item.id}`, data: { item } })
  const drop = useDroppable({ id: `item:${item.id}`, data: { type: 'item', item } })
  const cls = ['it', item.done ? 'done' : '', drag.isDragging ? 'ghost' : '', drop.isOver ? 'over' : '']
  return (
    <div
      ref={(n) => {
        drag.setNodeRef(n)
        drop.setNodeRef(n)
      }}
      className={cls.filter(Boolean).join(' ')}
      data-item-id={item.id}
      {...drag.attributes}
      role="listitem"
      aria-roledescription="item arrastável"
      aria-label={item.title}
      {...drag.listeners}
    >
      <RowView item={item} onOpen={() => openItem(item)} />
    </div>
  )
}
