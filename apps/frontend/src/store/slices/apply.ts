import { reactive, ref } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import type { ParseKeys } from 'i18next'
import { msg, type Message, text } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'
import { StatusResultSchema } from '@shared/zod/common.dto'

export interface ApplySlice {
  /** Saved on the firewall but not yet applied. */
  pending: boolean
  applying: boolean
  error: Message[] | null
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
   * Keeps the pending flag in localStorage under this key, so the pending bar
   * survives a reload. The flag is per browser: it does not know about changes
   * saved or applied from another browser or by someone else, so the bar can
   * show after the changes were already applied. Applying again is harmless.
   * Without a key the flag lives in memory only.
   */
  storageKey?: string
}

export function applySlice(options: ApplyOptions): ApplySlice {
  const { id } = options
  // useLocalStorage falls back to the plain default when there is no window.
  const pending = options.storageKey ? useLocalStorage(options.storageKey, false) : ref(false)
  /** Counts the calls of `mark`. */
  let marks = 0
  function fail(message: Message[]) {
    state.error = message
    bus.emit('notify', { severity: 'danger', message, id })
  }
  const state = reactive({
    pending,
    applying: false,
    error: null as Message[] | null,
    mark() {
      marks++
      state.pending = true
    },
    settle() {
      state.pending = false
      state.error = null
    },
    checkpoint() {
      const before = marks
      return () => {
        if (marks === before) state.settle()
        else state.error = null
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
        bus.emit('notify', { severity: 'success', message: msg(options.applied), id })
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
