import { computed, reactive } from 'vue'
import type { Message } from '@shared/i18n/message'
import { failure, isRefusal } from '@/lib/apiErrors'

/** The revoked count of one authority: loading, known, or not to be had. */
export type RevokedCount =
  | { state: 'loading' }
  | { state: 'done'; count: number }
  | { state: 'failed'; error: Message[] }

export interface RevokedCounts {
  /** By authority; an authority that nobody asked about is absent. */
  byId: Record<string, RevokedCount>
  /** Why a count failed, for all that did: they ask the same of the firewall. null while none has. */
  readonly error: Message[] | null
  /** As `ListSlice.denied`. */
  readonly denied: boolean
  /** Counts the authorities not yet counted, and those whose count failed. */
  request(ids: readonly string[]): void
  /** Counts one authority again, before the others that wait. */
  refresh(id: string): void
  /** Drops what is known of one authority, e.g. because its list is gone. */
  forget(id: string): void
  /** Drops the requests that have not started and the failures, e.g. because the tab is left. */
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
  loadFailed,
}: {
  fetch(id: string): Promise<number>
  limit: number
  /** The sentence for a failed count. */
  loadFailed: Message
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
          (error): RevokedCount => ({ state: 'failed', error: failure(error, loadFailed) })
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

  const byId = reactive<Record<string, RevokedCount>>({})
  const error = computed(() => {
    for (const count of Object.values(byId)) if (count.state === 'failed') return count.error
    return null
  })
  const state: RevokedCounts = reactive({
    byId,
    get error() {
      return error.value
    },
    get denied() {
      return isRefusal(error.value)
    },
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
      for (const [id, { state: step }] of Object.entries(state.byId)) {
        if (step === 'failed') delete state.byId[id]
      }
    },
  })
  return state
}
