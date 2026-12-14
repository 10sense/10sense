import { reactive, ref } from 'vue'
import type { Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'

export interface ListSlice<Row> {
  rows: Row[]
  loading: boolean
  /**
   * Whether the list has no entries, as the firewall last answered: null until
   * its first answer, so a view shows neither a table nor "There are none"
   * before it knows. A reload keeps the last answer; a failed load is false
   * (the table stays, and the page says why).
   */
  readonly empty: boolean | null
  error: Message[] | null
  /** Only the newest call may write state. */
  load(): Promise<void>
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
  /** The firewall has answered with rows, possibly none. */
  const answered = ref(false)
  const state = reactive({
    rows: [] as Row[],
    loading: false,
    error: null as Message[] | null,
    get empty(): boolean | null {
      if (state.error) return false
      return answered.value ? state.rows.length === 0 : null
    },
    async load() {
      const call = ++latest
      state.loading = true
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
        if (call === latest) state.loading = false
      }
    },
  }) as unknown as ListSlice<Row>
  return state
}
