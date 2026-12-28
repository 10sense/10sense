import {
  computed,
  getCurrentScope,
  inject,
  onScopeDispose,
  type ComputedRef,
  type InjectionKey,
} from 'vue'
import { useRoute } from 'vue-router'
import type { ParseKeys } from 'i18next'
import type { Message } from '@shared/i18n/message'
import type { Notification } from '@/lib/bus'
import {
  useReconfigureStore,
  type ApplyResult,
  type SourceId,
} from '@/features/app/stores/reconfigureStore'
import { pages, sources, type PageKey } from './registry'

/**
 * - idle: nothing pending; no button.
 * - pending: saved, not applied; the button asks to apply.
 * - applying: the apply runs.
 * - success: applied; stays until a button that shows it dismisses it.
 * - error: the last apply failed; stays until the next apply.
 */
export type Phase = 'idle' | 'pending' | 'applying' | 'success' | 'error'

/** One source as the buttons show it. */
export interface SourceView {
  id: SourceId
  /** The source's own label, else the title of its first page. */
  labelKey: ParseKeys
  /** The pages that declare it. */
  pages: PageKey[]
  phase: Phase
  /** What is pending, oldest first. */
  changes: Notification[]
  /** Why the last apply failed. */
  error: Message[] | null
  /** How the last apply went, until it is dismissed. */
  result: Message | null
}

/** What the app shell's orchestrator offers the pages inside it. */
export interface ReconfigureContext {
  /** The sources of the page on screen that are not idle. */
  page: ComputedRef<SourceView[]>
  /** Every source that is not idle, whichever page it is on. */
  all: ComputedRef<SourceView[]>
  /** How many sources are not idle. */
  count: ComputedRef<number>
  /** How a source is shown. */
  phase(id: SourceId): Phase
  /** Applies in order, and stops at the first failure. */
  apply(ids: SourceId | SourceId[]): Promise<ApplyResult[]>
  /** The success of the last apply is no longer on show. */
  dismiss(id: SourceId): void
  /** Calls `fn` when the source applied; stops with the caller's scope. */
  onApplied(id: SourceId, fn: (result: ApplyResult) => void): void
  /** Calls `fn` when the apply of the source failed; stops with the caller's scope. */
  onFailed(id: SourceId, fn: (result: ApplyResult) => void): void
}

export const reconfigureKey: InjectionKey<ReconfigureContext> = Symbol('reconfigure')

/**
 * The orchestrator's state, over the reconfigure store: for the pages on
 * screen, and how applying went. Needs the route.
 */
export function createReconfigure(): ReconfigureContext {
  const store = useReconfigureStore()
  const route = useRoute()

  function phase(id: SourceId): Phase {
    if (store.live[id]?.applying) return 'applying'
    if (store.live[id]?.error) return 'error'
    if (store.saved[id]?.pending) return 'pending'
    return store.live[id]?.result ? 'success' : 'idle'
  }

  function view(id: SourceId): SourceView {
    const { source, pages: on } = sources[id]!
    return {
      id,
      labelKey: source.labelKey ?? pages[on[0]!]!.titleKey,
      pages: on,
      phase: phase(id),
      changes: store.saved[id]?.changes ?? [],
      error: store.live[id]?.error ?? null,
      result: store.live[id]?.result ?? null,
    }
  }
  const shown = (id: SourceId) => id in sources && phase(id) !== 'idle'

  const current = computed(() => (route.meta.page ? pages[route.meta.page] : undefined))
  const page = computed(() =>
    (current.value?.sources ?? []).filter(({ id }) => shown(id)).map(({ id }) => view(id))
  )
  const all = computed(() => Object.keys(sources).filter(shown).map(view))

  async function apply(wanted: SourceId | SourceId[]) {
    const results: ApplyResult[] = []
    for (const id of Array.isArray(wanted) ? wanted : [wanted]) {
      const result = await store.apply(sources[id]!.source)
      results.push(result)
      if (!result.ok) break
    }
    return results
  }

  function onResult(id: SourceId, wanted: boolean, fn: (result: ApplyResult) => void) {
    // Removed with the scope of the caller, e.g. the view that asked.
    const stop = store.$onAction(({ name, args, after }) => {
      if (name === 'apply' && args[0].id === id) {
        after((result) => {
          if (result.ok === wanted) fn(result)
        })
      }
    }, true)
    if (getCurrentScope()) onScopeDispose(stop)
  }

  return {
    page,
    all,
    count: computed(() => all.value.length),
    phase,
    apply,
    dismiss: store.dismiss,
    onApplied: (id, fn) => onResult(id, true, fn),
    onFailed: (id, fn) => onResult(id, false, fn),
  }
}

/** The orchestrator's context: for what is inside the app shell. */
export function useReconfigure(): ReconfigureContext {
  const context = inject(reconfigureKey)
  if (!context) throw new Error('useReconfigure: no ReconfigureOrchestrator above this component')
  return context
}
