import { reactive } from 'vue'
import type { Message } from '@shared/i18n/message'
import { failure as defaultFailure } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'
import type { ApplySlice } from './apply'

export interface ActionSlice<Args extends unknown[]> {
  /** One of its calls runs: disable its buttons. */
  busy: boolean
  /** The `key` of the call that runs, for the spinner on the button that started it. */
  running: string | null
  /** Why the last call failed, if `ActionError` shows it. */
  error: Message[] | null
  /** Returns true when it succeeded. Does nothing while a call runs. */
  run(...args: Args): Promise<boolean>
  /**
   * Drops the error, as it would be taken for that of something else: the
   * drawer now shows another record. A call that still runs then notifies its
   * failure instead. `ActionError` calls this.
   */
  clear(): void
  /**
   * Says that the error is on screen, until the returned function is called.
   * While it is on no screen, failures are notified. `ActionError` calls this.
   */
  attach(): () => void
}

/** A complete sentence, or one that depends on the call. */
type CallMessage<Args extends unknown[]> = Message | ((...args: Args) => Message)

export interface ActionOptions<Args extends unknown[]> {
  /** The sentence for a failure, e.g. "Could not remove the user." */
  failed: CallMessage<Args>
  /**
   * Does everything: the request, then what follows it, e.g. reload the list
   * and mark pending. When the firewall refuses, it returns the reasons, which
   * follow `failed`; `[]` when there are none. Anything it throws is a failure.
   */
  run(...args: Args): Promise<Message[] | void>
  /** Tells calls apart in `running`, e.g. by the id of the record. */
  key?(...args: Args): string
  /** The notification after a success. */
  done?: CallMessage<Args>
  /**
   * The source that the action leaves to apply, e.g. a removal: `done` is then
   * listed in its changes, with the saves, instead of a toast. Actions that
   * leave nothing to apply do not set it.
   */
  apply?: ApplySlice
  /** Turns what `run` throws into messages, e.g. `downloadFailure` for a download. */
  failure?(error: unknown, what: Message): Message[]
}

/**
 * Something done once on request, such as removing a record, restarting a
 * service or downloading a file. One call runs at a time.
 */
export function actionSlice<Args extends unknown[]>(
  options: ActionOptions<Args>
): ActionSlice<Args> {
  const { failure = defaultFailure } = options
  const sentence = (message: CallMessage<Args>, args: Args) =>
    typeof message === 'function' ? message(...args) : message

  /** Returns why the call failed, or null. */
  async function attempt(args: Args): Promise<Message[] | null> {
    const failed = sentence(options.failed, args)
    try {
      const reasons = await options.run(...args)
      return reasons ? [failed, ...reasons] : null
    } catch (error) {
      return failure(error, failed)
    }
  }

  /** How many `ActionError`s show the error. */
  let viewers = 0
  /** The call that runs was started on a page or record that the user has left. */
  let isAbandoned = false
  const state = reactive({
    busy: false,
    running: null as string | null,
    error: null as Message[] | null,
    async run(...args: Args): Promise<boolean> {
      if (state.busy) return false
      isAbandoned = false
      state.running = options.key?.(...args) ?? null
      state.busy = true
      state.error = null
      let error: Message[] | null
      try {
        error = await attempt(args)
      } finally {
        state.busy = false
        state.running = null
      }
      if (error) {
        if (viewers > 0 && !isAbandoned) state.error = error
        else bus.emit('notify', { severity: 'danger', message: error })
        return false
      }
      if (options.done) {
        const done = { severity: 'success' as const, message: sentence(options.done, args) }
        if (options.apply) options.apply.mark(done)
        else bus.emit('notify', done)
      } else options.apply?.mark()
      return true
    },
    clear() {
      isAbandoned = true
      state.error = null
    },
    attach() {
      viewers++
      return () => {
        if (--viewers === 0) state.clear()
      }
    },
  }) as unknown as ActionSlice<Args>
  return state
}
