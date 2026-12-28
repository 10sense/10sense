import { computed, reactive } from 'vue'
import type { Message } from '@shared/i18n/message'
import type { Notification } from '@/lib/bus'
import {
  useReconfigureStore,
  type AfterApply,
  type ApplyResult,
  type Source,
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
  /** Runs after each successful apply, e.g. reloads the lists. */
  afterApply?: AfterApply
}

/**
 * A store's view of a source, over `useReconfigureStore`: that holds what is
 * pending (kept across reloads), and the orchestrator and its buttons read it.
 * Several stores may have one of the same source. Needs an active Pinia.
 */
export function applySlice(source: Source, options: ApplyOptions = {}): ApplySlice {
  const { id } = source
  const store = useReconfigureStore()
  if (options.afterApply) store.after(id, options.afterApply)
  const saved = () => store.saved[id]
  return reactive({
    pending: computed(() => saved()?.pending ?? false),
    applying: computed(() => store.live[id]?.applying ?? false),
    error: computed(() => store.live[id]?.error ?? null),
    changes: computed(() => saved()?.changes ?? []),
    mark: (change?: Notification) => store.mark(id, change),
    settle: () => store.settle(id),
    checkpoint: () => store.checkpoint(id),
    apply: () => store.apply(source),
  }) as unknown as ApplySlice
}
