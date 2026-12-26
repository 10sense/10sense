import { reactive, ref } from 'vue'
import type { Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import type { TableOptions } from '@/lib/api'
import { createLoader, type Loader } from './loader'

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
  /** As `ListSlice.attempted`. */
  readonly attempted: boolean
  error: Message[] | null
  /** As `ListSlice.denied`. */
  readonly denied: boolean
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
  let last: PageQuery = { page: 1, itemsPerPage: 25, sortBy: [] }
  const answered = ref(false)
  const loader: Loader<[query: PageQuery]> = createLoader({
    state: () => state,
    hasAnswer: () => answered.value,
    fetch: options.fetch,
    receive({ rows, total }: { rows: Row[]; total: number }) {
      state.rows = rows
      state.total = total
      answered.value = true
    },
    describeError: (error) => failure(error, options.loadFailed),
  })
  const state: PagedSlice<Row> = reactive({
    rows: [] as Row[],
    total: 0,
    loading: false,
    error: null as Message[] | null,
    denied: false,
    get empty(): boolean | null {
      return answered.value ? state.total === 0 : null
    },
    get loaded(): boolean {
      return answered.value
    },
    get attempted(): boolean {
      return answered.value || state.error !== null
    },
    load(query: PageQuery) {
      last = query
      return loader.load(query)
    },
    reload: () => state.load(last),
    clear() {
      loader.reset()
      state.rows = []
      state.total = 0
      answered.value = false
    },
  }) as unknown as PagedSlice<Row>
  return state
}
