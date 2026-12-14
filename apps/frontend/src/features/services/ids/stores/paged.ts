import { reactive, ref } from 'vue'
import type { Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'

/** The page the table shows, as `useDataTable`'s server mode gives it. */
export interface PageQuery {
  /** Counts from 1. */
  page: number
  pageSize: number
  sort: { id: string; desc: boolean } | null
}

export interface PagedSlice<Row> {
  /** The rows of the page asked for last. */
  rows: Row[]
  /** The rows on all pages, as the firewall counts them. */
  total: number
  loading: boolean
  /** As `ListSlice.empty`: null until the firewall's first answer. */
  readonly empty: boolean | null
  error: Message[] | null
  /** Asks for a page; only the newest call may write state. */
  load(query: PageQuery): Promise<void>
  /** Asks for the last page again. */
  reload(): Promise<void>
}

/**
 * One page of a list the firewall pages and sorts itself, too long to load
 * whole (IDS alerts and installed rules). As `listSlice` otherwise.
 */
export function pagedSlice<Row>(options: {
  loadFailed: Message
  fetch(query: PageQuery): Promise<{ rows: Row[]; total: number }>
}): PagedSlice<Row> {
  let latest = 0
  let last: PageQuery = { page: 1, pageSize: 25, sort: null }
  const answered = ref(false)
  const state = reactive({
    rows: [] as Row[],
    total: 0,
    loading: false,
    error: null as Message[] | null,
    get empty(): boolean | null {
      if (state.error) return false
      return answered.value ? state.total === 0 : null
    },
    async load(query: PageQuery) {
      last = query
      const call = ++latest
      state.loading = true
      try {
        const { rows, total } = await options.fetch(query)
        if (call !== latest) return
        state.rows = rows
        state.total = total
        answered.value = true
        state.error = null
      } catch (error) {
        if (call !== latest) return
        state.error = failure(error, options.loadFailed)
      } finally {
        if (call === latest) state.loading = false
      }
    },
    reload: () => state.load(last),
  }) as unknown as PagedSlice<Row>
  return state
}
