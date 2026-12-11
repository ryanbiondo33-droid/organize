import type { SupabaseClient } from '@supabase/supabase-js'
import type { Change, Store } from '../store/store'

type Table = Change['table']
const TABLES: Table[] = ['items', 'habits', 'habit_checks']
const CONFLICT: Record<Table, string> = { items: 'id', habits: 'id', habit_checks: 'habit_id,date' }
const KEY = 'org:lastPulled'
const INTERVAL_MS = 30_000

type Pulled = Record<Table, number>

function readPulled(): Pulled {
  const base: Pulled = { items: 0, habits: 0, habit_checks: 0 }
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Pulled>
    for (const t of TABLES) if (typeof raw[t] === 'number') base[t] = raw[t]
  } catch {
    /* ignore */
  }
  return base
}

function writePulled(p: Pulled) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* ignore */
  }
}

export function startSync(store: Store, client: SupabaseClient): () => void {
  let stopped = false
  let inFlight = false
  let rerun = false

  async function push() {
    const outbox = store.takeOutbox()
    for (const table of TABLES) {
      const changes = outbox.filter((c) => c.table === table)
      if (changes.length === 0) continue
      const { error } = await client
        .from(table)
        .upsert(changes.map((c) => c.row), { onConflict: CONFLICT[table] })
      if (error) throw error
      await store.ackOutbox(changes.map((c) => c.id))
    }
  }

  async function pull() {
    const last = readPulled()
    for (const table of TABLES) {
      const { data, error } = await client.from(table).select('*').gt('updated_at', last[table])
      if (error) throw error
      const rows = (data ?? []) as Record<string, unknown>[]
      if (rows.length === 0) continue
      const changes: Change[] = rows.map((r) => {
        const { user_id: _u, ...row } = r
        void _u
        return { id: crypto.randomUUID(), table, row, updated_at: Number(row.updated_at) }
      })
      await store.applyRemote(changes)
      last[table] = Math.max(last[table], ...changes.map((c) => c.updated_at))
      writePulled(last)
    }
  }

  async function run() {
    if (stopped) return
    if (inFlight) {
      rerun = true
      return
    }
    inFlight = true
    try {
      await store.load()
      await push()
      await pull()
    } catch (e) {
      console.warn('sync falhou', e)
    } finally {
      inFlight = false
    }
    if (rerun && !stopped) {
      rerun = false
      void run()
    }
  }

  const trigger = () => void run()
  const timer = setInterval(trigger, INTERVAL_MS)
  window.addEventListener('online', trigger)
  window.addEventListener('focus', trigger)

  let channel = client.channel('org-sync')
  for (const table of TABLES) {
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, trigger)
  }
  channel.subscribe()

  trigger()

  return () => {
    stopped = true
    clearInterval(timer)
    window.removeEventListener('online', trigger)
    window.removeEventListener('focus', trigger)
    void client.removeChannel(channel)
  }
}
