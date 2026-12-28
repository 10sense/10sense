import { reactive, ref } from 'vue'
import type { Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import { createLoader, type Loader } from './loader'

export interface ListSlice<Row> {
  rows: Row[]
  loading: boolean
  /**
   * Whether the list has no entries, as the firewall last answered: null until
   * its first answer, so a view shows neither a table nor "There are none"
   * before it knows. A reload keeps the last answer, and so does a failed one;
   * a first load that fails leaves it null (`error` says why).
   */
  readonly empty: boolean | null
  /** The firewall has answered at least once: a record that is not in `rows` is gone. */
  readonly loaded: boolean
  /** A load has ended, with an answer or an error: the list has been asked for. */
  readonly attempted: boolean
  error: Message[] | null
  /** Only the newest call may write state. */
  load(): Promise<void>
  /**
   * As `load`, for a poll: nothing shows it as loading once the firewall has
   * answered or a load has failed, and it stands back while another load runs.
   */
  loadQuietly(): Promise<void>
  /**
   * Loads unless the firewall has answered and the last load did not fail, for
   * a caller that needs what another may have loaded already. It joins a load
   * that is running: the promise resolves once that has ended.
   */
  ensureLoaded(): Promise<void>
  /** Back to before the first answer, e.g. for another list in its place; a load still running is dropped. */
  clear(): void
}

export interface ListOptions<Row> {
  /** The sentence for a failed load, e.g. "Could not load the gateways." */
  loadFailed: Message
  /** Returns normalized rows. `previous` lets a reload keep what it knows. */
  fetch(previous: Row[]): Promise<Row[]>
  /** Words a failed load; by default `loadFailed` and the firewall's reason. */
  describeError?(error: unknown, what: Message): Message[]
}

export function listSlice<Row>(options: ListOptions<Row>): ListSlice<Row> {
  /** The firewall has answered with rows, possibly none. */
  const answered = ref(false)
  const loader: Loader<[]> = createLoader({
    state: () => state,
    hasAnswer: () => answered.value,
    fetch: () => options.fetch(state.rows),
    receive(rows: Row[]) {
      state.rows = rows
      answered.value = true
    },
    describeError: (error) => (options.describeError ?? failure)(error, options.loadFailed),
  })
  const state: ListSlice<Row> = reactive({
    rows: [] as Row[],
    loading: false,
    error: null as Message[] | null,
    get empty(): boolean | null {
      return answered.value ? state.rows.length === 0 : null
    },
    get loaded(): boolean {
      return answered.value
    },
    get attempted(): boolean {
      return answered.value || state.error !== null
    },
    load: () => loader.load(),
    loadQuietly: () => loader.loadQuietly(),
    ensureLoaded: () => loader.ensureLoaded(),
    clear() {
      loader.reset()
      state.rows = []
      answered.value = false
    },
  }) as unknown as ListSlice<Row>
  return state
}
