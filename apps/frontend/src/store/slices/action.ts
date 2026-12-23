import { reactive } from 'vue'
import type { Message } from '@shared/i18n/message'
import { failure as defaultFailure } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'
import type { ApplySlice } from './apply'

export interface ActionSlice<Args extends unknown[]> {
  /** One of its calls runs. Another one does nothing meanwhile. */
  busy: boolean
  /** The `key` of the call that runs. */
  running: string | null
  /** How many calls were started so far: tells whose `error` it is. */
  calls: number
  /**
   * Why the last call failed. Show it with `ActionError` or `useActionError`,
   * which know whether it belongs to what is on screen.
   */
  error: Message[] | null
  /** Returns true when it succeeded. Does nothing while a call runs. */
  run(...args: Args): Promise<boolean>
  /** Forgets the error. */
  clear(): void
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
 * service or downloading a file. One call runs at a time. A failure is announced
 * as `action:failed` on the bus; the UI decides where to show it.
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

  const state = reactive({
    busy: false,
    running: null as string | null,
    calls: 0,
    error: null as Message[] | null,
    async run(...args: Args): Promise<boolean> {
      if (state.busy) return false
      state.running = options.key?.(...args) ?? null
      state.calls++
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
        state.error = error
        bus.emit('action:failed', { action: state, message: error })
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
      state.error = null
    },
  }) as unknown as ActionSlice<Args>
  return state
}
