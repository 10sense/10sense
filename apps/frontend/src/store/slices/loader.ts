import type { Message } from '@shared/i18n/message'
import { describing, isRefusal } from '@/lib/apiErrors'

export interface LoaderOptions<Answer, Args extends unknown[]> {
  /** The slice's state, of which the loader writes these three. */
  state(): { loading: boolean; error: Message[] | null; denied: boolean }
  /** The slice has an answer to keep showing, so a quiet load does not show. */
  hasAnswer(): boolean
  fetch(...args: Args): Promise<Answer>
  /** Writes the answer of the newest call to the slice. */
  receive(answer: Answer): void
  /** Words a failed load. */
  describeError(error: unknown): Message[]
}

export interface Loader<Args extends unknown[]> {
  /** Only the newest call writes state. */
  load(...args: Args): Promise<void>
  /**
   * As `load`, for a poll: nothing shows it as loading once there is an answer
   * or a load has failed, and it stands back while another load runs.
   */
  loadQuietly(...args: Args): Promise<void>
  /** Drops a load still running, and what the last one left in `loading`, `error` and `denied`. */
  reset(): void
}

/** How the slices that load something do it: `listSlice`, `pagedSlice` and `dataSlice`. */
export function createLoader<Answer, Args extends unknown[]>(
  options: LoaderOptions<Answer, Args>
): Loader<Args> {
  let latest = 0
  /** The newest call while it runs, else 0. */
  let running = 0

  async function run(quiet: boolean, args: Args) {
    const state = options.state()
    const call = (running = ++latest)
    if (!quiet || (!options.hasAnswer() && !state.error)) state.loading = true
    try {
      const answer = await options.fetch(...args)
      if (call !== latest) return
      options.receive(answer)
      state.error = null
      state.denied = false
    } catch (error) {
      if (call !== latest) return
      state.error = describing(error, options.describeError(error))
      state.denied = isRefusal(state.error)
    } finally {
      if (call === latest) {
        running = 0
        state.loading = false
      }
    }
  }

  return {
    load: (...args) => run(false, args),
    async loadQuietly(...args) {
      if (!running) await run(true, args)
    },
    reset() {
      latest++
      running = 0
      const state = options.state()
      state.loading = false
      state.error = null
      state.denied = false
    },
  }
}
