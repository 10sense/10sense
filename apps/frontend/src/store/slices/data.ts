import { reactive } from 'vue'
import type { Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'

export interface DataSlice<Data, Args extends unknown[]> {
  /** null until the first load; what was loaded last stays during and after a failed one. */
  data: Data | null
  loading: boolean
  error: Message[] | null
  /** Only the newest call may write state. */
  load(...args: Args): Promise<void>
  /**
   * As `load`, for a poll: nothing shows it as loading once there is data or a
   * load has failed, and it stands back while another load runs.
   */
  loadQuietly(...args: Args): Promise<void>
  /** Back to before the first load; a load still running is dropped. */
  clear(): void
}

export interface DataOptions<Data, Args extends unknown[]> {
  /** The sentence for a failed load. */
  loadFailed: Message
  fetch(...args: Args): Promise<Data>
}

/** Something read as a whole, such as what a chart shows. `listSlice` is for rows. */
export function dataSlice<Data, Args extends unknown[] = []>(
  options: DataOptions<Data, Args>
): DataSlice<Data, Args> {
  let latest = 0
  /** The newest call while it runs, else 0. */
  let running = 0
  async function run(quiet: boolean, args: Args) {
    const call = (running = ++latest)
    if (!quiet || (state.data === null && !state.error)) state.loading = true
    try {
      const data = await options.fetch(...args)
      if (call !== latest) return
      state.data = data as typeof state.data
      state.error = null
    } catch (error) {
      if (call !== latest) return
      state.error = failure(error, options.loadFailed)
    } finally {
      if (call === latest) {
        running = 0
        state.loading = false
      }
    }
  }
  const state = reactive({
    data: null as Data | null,
    loading: false,
    error: null as Message[] | null,
    load: (...args: Args) => run(false, args),
    loadQuietly: async (...args: Args) => {
      if (!running) await run(true, args)
    },
    clear() {
      latest++
      running = 0
      state.data = null
      state.loading = false
      state.error = null
    },
  }) as unknown as DataSlice<Data, Args>
  return state
}
