import { sortDay } from '../lib/order'
import { useStore } from '../store/useStore'
import { DropArea, ItemRow } from './dnd'

export function Inbox() {
  const { items } = useStore()
  const tasks = sortDay(items.filter((i) => i.date === null && i.kind === 'task'))
  return (
    <DropArea date={null} className="inb" label="Sem data">
      <h2 className="lbl">Sem data</h2>
      <div role="list" aria-label="Sem data">
        {tasks.map((i) => (
          <ItemRow key={i.id} item={i} />
        ))}
        {tasks.length === 0 && <p className="empty">Arraste para cá o que ainda não tem dia.</p>}
      </div>
    </DropArea>
  )
}
