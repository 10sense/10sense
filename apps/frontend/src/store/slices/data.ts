import { reactive } from 'vue'
import type { Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import { createLoader, type EnsureLoaded, type Loader } from './loader'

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
  /** Loads the data unless it is there and no load has failed since. Not on a slice whose `load` takes arguments. */
  ensureLoaded: EnsureLoaded<Args>
  /** Back to before the first load; a load still running is dropped. */
  clear(): void
}

export interface DataOptions<Data, Args extends unknown[]> {
  /** The sentence for a failed load. */
  loadFailed: Message
  /**
   * Declares the arguments it takes: a slice whose `fetch` has any gets no
   * `ensureLoaded`. An optional one counts too, though the type does not say so
   * unless `Args` has it.
   */
  fetch(...args: Args): Promise<Data>
  /** Words a failed load; by default `loadFailed` and the firewall's reason. */
  describeError?(error: unknown, what: Message): Message[]
}

/** Something read as a whole, such as what a chart shows. `listSlice` is for rows. */
export function dataSlice<Data, Args extends unknown[] = []>(
  options: DataOptions<Data, Args>
): DataSlice<Data, Args> {
  const loader: Loader<Args> = createLoader({
    state: () => state,
    hasAnswer: () => state.data !== null,
    fetch: options.fetch,
    receive: (data: Data) => void (state.data = data),
    describeError: (error) => (options.describeError ?? failure)(error, options.loadFailed),
  })
  const state: DataSlice<Data, Args> = reactive({
    data: null as Data | null,
    loading: false,
    error: null as Message[] | null,
    load: loader.load,
    loadQuietly: loader.loadQuietly,
    ...(options.fetch.length === 0 && { ensureLoaded: loader.ensureLoaded }),
    clear() {
      loader.reset()
      state.data = null
    },
  }) as unknown as DataSlice<Data, Args>
  return state
}
