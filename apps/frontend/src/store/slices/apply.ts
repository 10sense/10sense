import { computed, reactive, ref, type Ref } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import type { ParseKeys } from 'i18next'
import { msg, type Message, text } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import { bus, type Notification } from '@/lib/bus'
import { notifyPending } from '@/lib/pendingNotice'
import { StatusResultSchema } from '@shared/zod/common.dto'

export interface ApplySlice {
  /** Saved on the firewall but not yet applied. */
  pending: boolean
  applying: boolean
  error: Message[] | null
  /** When it was last marked, counted over all slices: tells which was marked last. */
  markedAt: number
  /**
   * The changes saved and not yet applied, oldest first, e.g. "Saved the
   * route.": what an apply lists. Kept like `pending`.
   */
  changes: Notification[]
  mark(): void
  /** Applies what was marked before; what is marked meanwhile stays pending. */
  apply(): Promise<void>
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
  /** Notification id, so each apply replaces the toast of the one before. */
  id: string
  /** Posts the reconfigure and returns the raw response. */
  run(): Promise<unknown>
  /** Runs after a successful apply, e.g. reload the lists. */
  afterApply?(): void | Promise<void>
  /**
   * Keeps the pending flag in localStorage under this key, and the changes under
   * `<key>.changes`, so the pending-changes button survives a reload. Both keys
   * are removed once applied. They are per browser: it does not know about changes
   * saved or applied from another browser or by someone else, so the button can
   * show after the changes were already applied. Applying again is harmless.
   * Without a key the flag lives in memory only.
   */
  storageKey?: string
}

/**
 * A ref kept in localStorage under `key`, or in memory without one. While it is
 * empty (false, or an empty list) there is no key.
 */
function kept<T extends boolean | unknown[]>(key: string | undefined, empty: T) {
  // useLocalStorage falls back to the plain default when there is no window.
  const stored = (
    key ? useLocalStorage<T | null>(key, empty, { writeDefaults: false }) : ref(empty)
  ) as Ref<T | null>
  const isEmpty = (value: T) => (Array.isArray(value) ? value.length === 0 : !value)
  // null removes the key; also one an earlier version stored empty.
  if (stored.value !== null && isEmpty(stored.value)) stored.value = null
  return computed<T>({
    get: () => stored.value ?? empty,
    set: (value) => (stored.value = isEmpty(value) ? null : value),
  })
}

/** The calls of `mark`, of every slice. */
let markCount = 0

export function applySlice(options: ApplyOptions): ApplySlice {
  const { id } = options
  const { storageKey } = options
  const pending = kept<boolean>(storageKey, false)
  const changes = kept<Notification[]>(storageKey && `${storageKey}.changes`, [])
  function fail(message: Message[]) {
    state.error = message
    notifyPending({ severity: 'danger', message, id }, 'outcome')
  }
  const state = reactive({
    pending,
    applying: false,
    error: null as Message[] | null,
    markedAt: 0,
    changes,
    mark() {
      state.markedAt = ++markCount
      state.pending = true
    },
    settle() {
      state.pending = false
      state.error = null
      state.changes = []
    },
    checkpoint() {
      const before = state.markedAt
      const listed = new Set(state.changes)
      return () => {
        if (state.markedAt === before) {
          state.settle()
          return
        }
        state.error = null
        // What was saved meanwhile is still pending, also the same change again.
        state.changes = state.changes.filter((change) => !listed.has(change))
      }
    },
    async apply() {
      if (state.applying) return
      state.applying = true
      state.error = null
      const settle = state.checkpoint()
      try {
        const result = StatusResultSchema.parse(await options.run())
        if (result.status !== 'ok') {
          // Stay pending: nothing was applied. The firewall may say why, e.g.
          // 'Service "unbound" failed to start.'
          const reason = typeof result.status_msg === 'string' ? result.status_msg.trim() : ''
          fail([
            msg('errors.apply_status', { status: result.status }),
            ...(reason ? [text(reason)] : []),
          ])
          return
        }
        settle()
        notifyPending({ severity: 'success', message: msg(options.applied), id }, 'outcome')
        bus.emit('system:changed')
        await options.afterApply?.()
      } catch (error) {
        fail(failure(error, msg('errors.apply')))
      } finally {
        state.applying = false
      }
    },
  }) as unknown as ApplySlice
  return state
}
