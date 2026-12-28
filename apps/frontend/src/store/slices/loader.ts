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

export interface Loader<Args extends unknown[]> {
  /** Only the newest call writes state. */
  load(...args: Args): Promise<void>
  /**
   * As `load`, for a poll: nothing shows it as loading once there is an answer
   * or a load has failed, and it stands back while another load runs.
   */
  loadQuietly(...args: Args): Promise<void>
  /**
   * Loads unless there is an answer without an error, for a caller that needs
   * what another may have loaded already. Without one it joins a load that is
   * running, so the promise resolves once the answer is there or the load has
   * failed. With one it does not wait for a reload.
   */
  ensureLoaded(...args: Args): Promise<void>
  /** Drops a load still running: it writes nothing. `error` stays as it is. */
  drop(): void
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
  /** The promise of that call, for `ensureLoaded` to join. */
  let pending: Promise<void> | null = null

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
        pending = null
        state.loading = false
      }
    }
  }

  function start(quiet: boolean, args: Args): Promise<void> {
    const call = run(quiet, args)
    // Not when it has ended already: a fetch that throws at once.
    if (running) pending = call
    return call
  }

  function drop() {
    latest++
    running = 0
    pending = null
    options.state().loading = false
  }

  return {
    load: (...args) => start(false, args),
    async loadQuietly(...args) {
      if (!running) await start(true, args)
    },
    ensureLoaded(...args) {
      if (options.hasAnswer() && !options.state().error) return Promise.resolve()
      return pending ?? start(false, args)
    },
    drop,
    reset() {
      drop()
      options.state().error = null
    },
  }
}
