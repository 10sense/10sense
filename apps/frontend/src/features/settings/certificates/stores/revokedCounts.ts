import { reactive } from 'vue'

/** The revoked count of one authority: loading, known, or not to be had. */
export type RevokedCount =
  | { state: 'loading' }
  | { state: 'done'; count: number }
  | { state: 'failed' }

export interface RevokedCounts {
  /** By authority; an authority that nobody asked about is absent. */
  byId: Record<string, RevokedCount>
  /** Counts the authorities not yet counted, and those whose count failed. */
  request(ids: readonly string[]): void
  /** Counts one authority again, before the others that wait. */
  refresh(id: string): void
  /** Drops what is known of one authority, e.g. because its list is gone. */
  forget(id: string): void
  /** Drops the requests that have not started, e.g. because the tab is left. */
  cancel(): void
}

/**
 * The revoked count of every row of the revocation tab. The firewall gives it
 * only with the whole list of one authority, so each count is a request of its
 * own. At most `limit` run at a time (a firewall with many authorities would
 * otherwise be asked for all of them at once), a count already known is not asked
 * for again, and a failed one fails alone.
 */
export function revokedCounts({
  fetch,
  limit,
}: {
  fetch(id: string): Promise<number>
  limit: number
}): RevokedCounts {
  /** Ids that wait for a free place, in order. */
  let queue: string[] = []
  /** The newest request per id: an answer to an older one is dropped. */
  const tickets = new Map<string, number>()
  let running = 0
  let issued = 0

  function pump() {
    while (running < limit) {
      const id = queue.shift()
      if (id === undefined) return
      const ticket = tickets.get(id)
      running++
      void fetch(id)
        .then(
          (count): RevokedCount => ({ state: 'done', count }),
          (): RevokedCount => ({ state: 'failed' })
        )
        .then((result) => {
          // Not the newest request for this id, or forgotten meanwhile.
          if (tickets.get(id) === ticket) state.byId[id] = result
        })
        .finally(() => {
          running--
          pump()
        })
    }
  }

  function enqueue(id: string, first: boolean) {
    tickets.set(id, ++issued)
    state.byId[id] = { state: 'loading' }
    queue = queue.filter((queued) => queued !== id)
    if (first) queue.unshift(id)
    else queue.push(id)
  }

  const state: RevokedCounts = reactive({
    byId: {} as Record<string, RevokedCount>,
    request(ids: readonly string[]) {
      for (const id of ids) {
        const known = state.byId[id]
        if (known && known.state !== 'failed') continue
        enqueue(id, false)
      }
      pump()
    },
    refresh(id: string) {
      enqueue(id, true)
      pump()
    },
    forget(id: string) {
      tickets.delete(id)
      queue = queue.filter((queued) => queued !== id)
      delete state.byId[id]
    },
    cancel() {
      for (const id of queue) {
        tickets.delete(id)
        delete state.byId[id]
      }
      queue = []
    },
  })
  return state
}
