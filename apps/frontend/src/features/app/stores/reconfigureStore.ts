import { computed, reactive, type Ref } from 'vue'
import { defineStore } from 'pinia'
import { useLocalStorage } from '@vueuse/core'
import type { ParseKeys } from 'i18next'
import { msg, text, type Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import { bus, type Notification } from '@/lib/bus'
import { StatusResultSchema } from '@shared/zod/common.dto'

/**
 * One apply: the id of its `applySlice` (e.g. `apply:unbound`). The registry
 * narrows it to the sources the pages declare.
 */
export type SourceId = string

/** What is kept of a source across reloads. */
export interface Saved {
  pending: boolean
  /** Saved and not applied, oldest first; de-duplicated by message. */
  changes: Notification[]
}

/** How an apply went. */
export type ApplyResult = { ok: true; message: Message } | { ok: false; error: Message[] }

/** What the store needs to apply a source; registered by its `applySlice`. */
export interface Runner {
  /** The "applied" notification, e.g. "Route changes applied." */
  applied: ParseKeys
  /** Posts the reconfigure and returns the raw response. */
  run(): Promise<unknown>
  /** Runs after a successful apply, e.g. reload the lists. */
  afterApply?(): void | Promise<void>
}

const STORAGE_KEY = '10sense.reconfigure'
const NOTHING: Saved = { pending: false, changes: [] }
/** Changes are the same when they say the same. */
const said = (change: Notification) => JSON.stringify(change.message)

/**
 * What is pending, source by source: what was saved and not applied, and how
 * applying it went. The apply slices (`applySlice`) write here, the pending
 * buttons read.
 *
 * What is pending is kept in localStorage, so it survives a reload. It is per
 * browser: it does not know about changes saved or applied from another
 * browser or by someone else, so it can show changes that were already
 * applied. Applying again is harmless.
 */
export const useReconfigureStore = defineStore('app/reconfigure', () => {
  // useLocalStorage falls back to the plain default when there is no window.
  const stored = useLocalStorage<Record<string, Saved> | null>(
    STORAGE_KEY,
    {},
    { writeDefaults: false }
  ) as Ref<Record<string, Saved> | null>
  // An empty record has no key.
  const saved = computed<Record<string, Saved>>({
    get: () => stored.value ?? {},
    set: (value) => (stored.value = Object.keys(value).length === 0 ? null : value),
  })

  /** How applying goes: memory only. */
  const live = reactive<
    Record<string, { applying: boolean; error: Message[] | null; result: Message | null }>
  >({})
  /** The calls of `mark`, per source. */
  const marks = new Map<SourceId, number>()
  const runners = new Map<SourceId, Runner>()
  const inflight = new Map<SourceId, Promise<ApplyResult>>()

  const of = (id: SourceId): Saved => saved.value[id] ?? NOTHING
  const applying = (id: SourceId) => live[id]?.applying ?? false
  const error = (id: SourceId) => live[id]?.error ?? null

  function keep(id: SourceId, next: Saved) {
    const others = Object.fromEntries(Object.entries(saved.value).filter(([key]) => key !== id))
    saved.value = next.pending ? { ...others, [id]: next } : others
  }

  /** The sources that are pending, applying or failed. */
  const pendingIds = computed(() =>
    [...new Set([...Object.keys(saved.value), ...Object.keys(live)])].filter(
      (id) => of(id).pending || applying(id) || error(id)
    )
  )

  /** Adds a change to what a source has pending; the same change again moves to the end. */
  function note(id: SourceId, change: Notification) {
    const now = of(id)
    const others = now.changes.filter((other) => said(other) !== said(change))
    keep(id, { pending: true, changes: [...others, change] })
  }

  /** Something was saved, and `change` says what. */
  function mark(id: SourceId, change?: Notification) {
    marks.set(id, (marks.get(id) ?? 0) + 1)
    if (change) note(id, change)
    else keep(id, { pending: true, changes: of(id).changes })
  }

  /** Nothing is pending any more: something else applied it. */
  function settle(id: SourceId) {
    keep(id, NOTHING)
    if (live[id]) live[id].error = null
  }

  /**
   * For an apply by something else that is about to start: call the returned
   * function when it has succeeded. Like `settle`, but what was marked after the
   * checkpoint stays pending.
   */
  function checkpoint(id: SourceId): () => void {
    const before = marks.get(id) ?? 0
    const listed = new Set(of(id).changes)
    return () => {
      if ((marks.get(id) ?? 0) === before) {
        settle(id)
        return
      }
      if (live[id]) live[id].error = null
      // What was saved meanwhile is still pending, also the same change again.
      const now = of(id)
      keep(id, { ...now, changes: now.changes.filter((change) => !listed.has(change)) })
    }
  }

  /** The success of the last apply is no longer on show. */
  function dismiss(id: SourceId) {
    if (live[id]) live[id].result = null
  }

  function register(id: SourceId, runner: Runner) {
    runners.set(id, runner)
  }

  async function run(id: SourceId, runner: Runner): Promise<ApplyResult> {
    // Through the reactive record: what `??=` returns is the object itself.
    live[id] ??= { applying: false, error: null, result: null }
    const mine = live[id]
    mine.applying = true
    mine.error = null
    mine.result = null
    const settled = checkpoint(id)
    const fail = (why: Message[]): ApplyResult => {
      mine.error = why
      return { ok: false, error: why }
    }
    try {
      const result = StatusResultSchema.parse(await runner.run())
      if (result.status !== 'ok') {
        // Stay pending: nothing was applied. The firewall may say why, e.g.
        // 'Service "unbound" failed to start.'
        const reason = typeof result.status_msg === 'string' ? result.status_msg.trim() : ''
        return fail([
          msg('errors.apply_status', { status: result.status }),
          ...(reason ? [text(reason)] : []),
        ])
      }
      settled()
      bus.emit('system:changed')
      // The apply worked: a failing refresh of what the page shows is not a failed apply.
      try {
        await runner.afterApply?.()
      } catch {
        // Nothing to do: the lists show what they had until they are loaded again.
      }
      // Before `applying` ends: no moment when nothing says how it went.
      const message = msg(runner.applied)
      mine.result = message
      return { ok: true, message }
    } catch (cause) {
      return fail(failure(cause, msg('errors.apply')))
    } finally {
      mine.applying = false
    }
  }

  /**
   * Applies a source: what was marked before stays to apply, what is marked
   * meanwhile stays pending. Applying a source that applies already is the
   * same apply.
   */
  function apply(id: SourceId): Promise<ApplyResult> {
    const running = inflight.get(id)
    if (running) return running
    const runner = runners.get(id)
    // Its store has not been created: nothing knows how to apply it.
    if (!runner) {
      const error = [msg('errors.apply')]
      live[id] ??= { applying: false, error: null, result: null }
      live[id].error = error
      return Promise.resolve({ ok: false, error })
    }
    const started = run(id, runner).finally(() => inflight.delete(id))
    inflight.set(id, started)
    return started
  }

  return {
    saved,
    live,
    pendingIds,
    note,
    mark,
    settle,
    checkpoint,
    dismiss,
    register,
    apply,
  }
})
