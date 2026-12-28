import type { Message } from '@shared/i18n/message'

export interface LoaderOptions<Answer, Args extends unknown[]> {
  /** The slice's state, of which the loader writes these two. */
  state(): { loading: boolean; error: Message[] | null }
  /** The slice has an answer to keep showing, so a quiet load does not show. */
  hasAnswer(): boolean
  fetch(...args: Args): Promise<Answer>
  /** Writes the answer of the newest call to the slice. */
  receive(answer: Answer): void
  /** Words a failed load. */
  describeError(error: unknown): Message[]
}

/**
 * Loads what is missing: before the first answer, or after a load that failed.
 * While a load runs it waits for that one. It ends once the newest load has,
 * with an answer or an error, and does not reject. Only where `load` takes no
 * arguments: an answer for others is not the one asked for.
 */
export type EnsureLoaded<Args extends unknown[]> = Args extends [] ? () => Promise<void> : never

export interface Loader<Args extends unknown[]> {
  /** Only the newest call writes state. */
  load(...args: Args): Promise<void>
  /**
   * As `load`, for a poll: nothing shows it as loading once there is an answer
   * or a load has failed, and it stands back while another load runs.
   */
  loadQuietly(...args: Args): Promise<void>
  ensureLoaded: EnsureLoaded<Args>
  /** Drops a load still running, and what the last one left in `loading` and `error`. */
  reset(): void
}

/** How the slices that load something do it: `listSlice`, `pagedSlice` and `dataSlice`. */
export function createLoader<Answer, Args extends unknown[]>(
  options: LoaderOptions<Answer, Args>
): Loader<Args> {
  let latest = 0
  /** The newest call while it runs, else 0. */
  let running = 0
  /** Ends with the newest call. */
  let newest = Promise.resolve()

  function start(quiet: boolean, args: Args) {
    return (newest = run(quiet, args))
  }

  async function run(quiet: boolean, args: Args) {
    const state = options.state()
    const call = (running = ++latest)
    if (!quiet || (!options.hasAnswer() && !state.error)) state.loading = true
    try {
      const answer = await options.fetch(...args)
      if (call !== latest) return
      options.receive(answer)
      state.error = null
    } catch (error) {
      if (call !== latest) return
      state.error = options.describeError(error)
    } finally {
      if (call === latest) {
        running = 0
        state.loading = false
      }
    }
  }

  async function ensureLoaded(...args: Args) {
    if (options.hasAnswer() && !options.state().error) return
    if (!running) void start(false, args)
    // Another load may replace the one waited for, which then ends without an answer.
    while (running) await newest
  }

  return {
    load: (...args) => start(false, args),
    async loadQuietly(...args) {
      if (!running) await start(true, args)
    },
    ensureLoaded: ensureLoaded as EnsureLoaded<Args>,
    reset() {
      latest++
      running = 0
      const state = options.state()
      state.loading = false
      state.error = null
    },
  }
}
