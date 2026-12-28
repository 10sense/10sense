import { reactive } from 'vue'
import type { Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import { createLoader, type Loader } from './loader'

interface DataState<Data, Args extends unknown[]> {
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

interface EnsureLoaded {
  /**
   * Loads unless there is data and the last load did not fail, for a caller
   * that needs what another may have loaded already. It joins a load that is
   * running: the promise resolves once that has ended.
   */
  ensureLoaded(): Promise<void>
}

/**
 * `ensureLoaded` only where `load` takes no arguments: data loaded for other
 * arguments is not what was asked for.
 */
export type DataSlice<Data, Args extends unknown[]> = DataState<Data, Args> &
  (Args extends [] ? EnsureLoaded : unknown)

export interface DataOptions<Data, Args extends unknown[]> {
  /** The sentence for a failed load. */
  loadFailed: Message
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
    ensureLoaded: loader.ensureLoaded,
    clear() {
      loader.reset()
      state.data = null
    },
  }) as unknown as DataSlice<Data, Args>
  return state
}
