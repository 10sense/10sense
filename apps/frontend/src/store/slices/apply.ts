import { computed, reactive } from 'vue'
import type { ParseKeys } from 'i18next'
import type { Message } from '@shared/i18n/message'
import type { Notification } from '@/lib/bus'
import {
  useReconfigureStore,
  type ApplyResult,
  type SourceId,
} from '@/features/app/stores/reconfigureStore'

export interface ApplySlice {
  /** Saved on the firewall but not yet applied. */
  pending: boolean
  applying: boolean
  error: Message[] | null
  /**
   * The changes saved and not yet applied, oldest first, e.g. "Saved the
   * route.": what an apply lists. Kept like `pending`.
   */
  changes: Notification[]
  /** Something was saved; `change` says what, for the list of what an apply applies. */
  mark(change?: Notification): void
  /** Applies what was marked before; what is marked meanwhile stays pending. */
  apply(): Promise<ApplyResult>
  /** Nothing is pending any more: something else applied it. */
  settle(): void
  /**
   * For an apply by something else that is about to start: call the returned
   * function when it has succeeded. Like `settle`, but what was marked after the
   * checkpoint stays pending.
   */
  checkpoint(): () => void
}

export interface ApplyOptions {
  /** The "applied" notification, e.g. "Route changes applied." */
  applied: ParseKeys
  /** The source: what is pending and applying is kept in the reconfigure store under it. */
  id: SourceId
  /** Posts the reconfigure and returns the raw response. */
  run(): Promise<unknown>
  /** Runs after a successful apply, e.g. reload the lists. */
  afterApply?(): void | Promise<void>
}

/**
 * The apply of a source, over `useReconfigureStore`: that holds what is
 * pending (kept across reloads), and the orchestrator and its buttons read it.
 * Needs an active Pinia.
 */
export function applySlice(options: ApplyOptions): ApplySlice {
  const { id, applied, run, afterApply } = options
  const store = useReconfigureStore()
  store.register(id, { applied, run, afterApply })
  const saved = () => store.saved[id]
  return reactive({
    pending: computed(() => saved()?.pending ?? false),
    applying: computed(() => store.live[id]?.applying ?? false),
    error: computed(() => store.live[id]?.error ?? null),
    changes: computed(() => saved()?.changes ?? []),
    mark: (change?: Notification) => store.mark(id, change),
    settle: () => store.settle(id),
    checkpoint: () => store.checkpoint(id),
    apply: () => store.apply(id),
  }) as unknown as ApplySlice
}
