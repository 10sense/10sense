import { reactive, ref } from 'vue'
import type { Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'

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
  error: Message[] | null
  /** Only the newest call may write state. */
  load(): Promise<void>
  /**
   * As `load`, for a poll: nothing shows it as loading once the firewall has
   * answered or a load has failed, and it stands back while another load runs.
   */
  loadQuietly(): Promise<void>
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
  let latest = 0
  /** The newest call while it runs, else 0. */
  let running = 0
  /** The firewall has answered with rows, possibly none. */
  const answered = ref(false)
  async function run(quiet: boolean) {
    const call = (running = ++latest)
    if (!quiet || (!answered.value && !state.error)) state.loading = true
    try {
      const rows = await options.fetch(state.rows as Row[])
      if (call !== latest) return
      state.rows = rows
      answered.value = true
      state.error = null
    } catch (error) {
      if (call !== latest) return
      state.error = (options.describeError ?? failure)(error, options.loadFailed)
    } finally {
      if (call === latest) {
        running = 0
        state.loading = false
      }
    }
  }
  const state = reactive({
    rows: [] as Row[],
    loading: false,
    error: null as Message[] | null,
    get empty(): boolean | null {
      return answered.value ? state.rows.length === 0 : null
    },
    get loaded(): boolean {
      return answered.value
    },
    load: () => run(false),
    loadQuietly: async () => {
      if (!running) await run(true)
    },
    clear() {
      latest++
      running = 0
      state.rows = []
      answered.value = false
      state.loading = false
      state.error = null
    },
  }) as unknown as ListSlice<Row>
  return state
}
