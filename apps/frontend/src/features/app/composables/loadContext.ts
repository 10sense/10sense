import {
  computed,
  inject,
  onUnmounted,
  provide,
  shallowReactive,
  unref,
  type ComputedRef,
  type InjectionKey,
  type MaybeRef,
} from 'vue'
import type { Message } from '@shared/i18n/message'

type LoadError = Message[] | null
type Retry = (() => unknown) | undefined

/** A list's frame, by the error it was given itself: undefined when it goes by its tab's. */
type OwnError = () => LoadError | undefined

/** What a tab, or a list's frame in it, tells its content about the load. */
interface LoadContext {
  /** The load failed: what is inside leaves out the data, also from before. Why is said once, around it. */
  failed: ComputedRef<boolean>
  /** The list still waits for its first answer: placeholder rows, whatever its table was told. */
  pending: ComputedRef<boolean>
  /** For the list frames inside a tab or page: its error, which one of them shows. */
  tab?: {
    error: ComputedRef<LoadError>
    retry: ComputedRef<Retry>
    /** The mounted frames, in the order they were mounted. */
    frames: OwnError[]
    /** The frame that shows the error; undefined when none does. */
    shownBy: ComputedRef<OwnError | undefined>
  }
}
const loadContextKey: InjectionKey<LoadContext> = Symbol('load-context')

/** Whether the load failed or waits for its first answer, as the nearest tab or list frame knows; neither without one. */
export function useLoadContext(): Pick<LoadContext, 'failed' | 'pending'> {
  return inject(
    loadContextKey,
    () => ({ failed: computed(() => false), pending: computed(() => false) }),
    true
  )
}

/**
 * Tells what is inside a tab, or a page with several lists, why its load
 * failed (`error`) and how to load again. A list's frame inside shows the error
 * in place of its table: the first that has no error of its own, or one whose
 * own error is this very one. The caller shows it itself only while not
 * `isShownInside`.
 */
export function provideTabLoad(error: () => LoadError | undefined, retry: MaybeRef<Retry>) {
  const tabError = computed(() => error() ?? null)
  const frames = shallowReactive<OwnError[]>([])
  const shownBy = computed(() =>
    tabError.value
      ? (frames.find((own) => own() === tabError.value) ??
        frames.find((own) => own() === undefined))
      : undefined
  )
  provide(loadContextKey, {
    failed: computed(() => tabError.value !== null),
    pending: computed(() => false),
    tab: { error: tabError, retry: computed(() => unref(retry)), frames, shownBy },
  })
  return { isShownInside: computed(() => shownBy.value !== undefined) }
}

/**
 * The load of a list's frame (`TableContainer`), which it tells its table: the
 * frame's own error, or without one (undefined) its tab's. `error` is what the
 * frame shows: null too where the tab's is shown by another frame.
 */
export function provideFrameLoad(frame: {
  error: OwnError
  retry: () => Retry
  /** The list's `empty`: null before the first answer. */
  empty: () => boolean | null
}) {
  const tab = inject(loadContextKey, undefined)?.tab
  const own = frame.error
  if (tab) {
    tab.frames.push(own)
    onUnmounted(() => tab.frames.splice(tab.frames.indexOf(own), 1))
  }
  const isOwn = computed(() => own() !== undefined)
  const failed = computed(() => !!(isOwn.value ? own() : tab?.error.value))
  const pending = computed(() => frame.empty() === null && !failed.value)
  provide(loadContextKey, { failed, pending })
  return {
    failed,
    pending,
    error: computed(() =>
      isOwn.value ? own() : tab?.shownBy.value === own ? tab.error.value : null
    ),
    retry: computed(() => (isOwn.value ? frame.retry() : tab?.retry.value)),
  }
}
