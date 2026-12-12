import type { SupabaseClient } from '@supabase/supabase-js'
import type { Change, Store } from '../store/store'

type Table = Change['table']
const TABLES: Table[] = ['items', 'habits', 'habit_checks']
const CONFLICT: Record<Table, string> = { items: 'id', habits: 'id', habit_checks: 'habit_id,date' }
const KEY = 'org:lastPulled'
const INTERVAL_MS = 30_000
const DEBOUNCE_MS = 1000
const PAGE = 500
const OVERLAP = 50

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
      // Reler uma janela de sobreposição cobre commits fora de ordem; o LWW do applyRemote torna isso inofensivo.
      let from = Math.max(0, last[table] - OVERLAP)
      for (;;) {
        const { data, error } = await client
          .from(table)
          .select('*')
          .gt('synced_at', from)
          .order('synced_at', { ascending: true })
          .limit(PAGE)
        if (error) throw error
        const rows = (data ?? []) as Record<string, unknown>[]
        if (rows.length === 0) break
        const changes: Change[] = rows.map((r) => {
          const { user_id: _u, synced_at: _s, ...row } = r
          void _u
          void _s
          return { id: crypto.randomUUID(), table, row, updated_at: Number(row.updated_at) }
        })
        await store.applyRemote(changes)
        from = Number(rows[rows.length - 1].synced_at)
        last[table] = Math.max(last[table], from)
        writePulled(last)
        if (rows.length < PAGE) break
      }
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

  // Edições locais disparam o push após 1 s de calmaria.
  let debounce: ReturnType<typeof setTimeout> | undefined
  const unsubscribe = store.subscribe(() => {
    clearTimeout(debounce)
    debounce = setTimeout(trigger, DEBOUNCE_MS)
  })
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') trigger()
  }
  document.addEventListener('visibilitychange', onVisibility)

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
    document.removeEventListener('visibilitychange', onVisibility)
    unsubscribe()
    clearTimeout(debounce)
    void client.removeChannel(channel)
  }
}
