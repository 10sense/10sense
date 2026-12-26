import { reactive, ref } from 'vue'
import type { Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import type { TableOptions } from '@/lib/api'

/** The page the table shows: `DataTable`'s `update:options`, which `load` takes as it is. */
export type PageQuery = TableOptions

export interface PagedSlice<Row> {
  /** The rows of the page asked for last. */
  rows: Row[]
  /** The rows on all pages, as the firewall counts them. */
  total: number
  loading: boolean
  /** As `ListSlice.empty`: null until the firewall's first answer. */
  readonly empty: boolean | null
  /** As `ListSlice.loaded`. */
  readonly loaded: boolean
  error: Message[] | null
  /** Asks for a page; only the newest call may write state. */
  load(query: PageQuery): Promise<void>
  /** Asks for the last page again. */
  reload(): Promise<void>
  /** Back to before the first answer, e.g. for another list in its place; a load still running is dropped. */
  clear(): void
}

/**
 * One page of a list the firewall pages, sorts and searches itself, too long
 * to load whole (e.g. IDS alerts, the entries of a pf table). As `listSlice`
 * otherwise.
 */
export function pagedSlice<Row>(options: {
  loadFailed: Message
  fetch(query: PageQuery): Promise<{ rows: Row[]; total: number }>
}): PagedSlice<Row> {
  let latest = 0
  let last: PageQuery = { page: 1, itemsPerPage: 25, sortBy: [] }
  const answered = ref(false)
  const state = reactive({
    rows: [] as Row[],
    total: 0,
    loading: false,
    error: null as Message[] | null,
    get empty(): boolean | null {
      return answered.value ? state.total === 0 : null
    },
    get loaded(): boolean {
      return answered.value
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
    clear() {
      latest++
      state.rows = []
      state.total = 0
      answered.value = false
      state.loading = false
      state.error = null
    },
  }) as unknown as PagedSlice<Row>
  return state
}
