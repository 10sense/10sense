import { reactive, toRaw } from 'vue'
import { i18next } from '@shared/i18n'
import { looseT, renderMessage } from '@shared/i18n/message'
import { bus, type Notification } from './bus'

// Toasts. Stores emit `notify` on the bus; this file turns each one into a
// snackbar in the queue that `ToastQueue.vue` shows (top centre).

const TIMEOUT = 5000

export interface ToastMessage {
  text: string
  color: 'success' | 'info' | 'warning' | 'error'
  /** Milliseconds, or -1 to stay until dismissed. */
  timeout: number
  /** Which action the message has (see `actionOf`), as an attribute of its snackbar. */
  'data-toast'?: number
  /** Called by the queue when the message goes. */
  onDismiss?: () => void
}

/** The messages waiting to be shown; a message leaves this list when it is shown. */
export const toastState = reactive({ queued: [] as ToastMessage[] })

/** Errors and warnings stay until dismissed. */
const severities = {
  success: { color: 'success', timeout: TIMEOUT },
  info: { color: 'info', timeout: TIMEOUT },
  warning: { color: 'warning', timeout: -1 },
  danger: { color: 'error', timeout: -1 },
} as const

/** The key of each queued message: a notification id, or its text. */
const keys = new WeakMap<ToastMessage, string>()

export interface ToastAction {
  text: string
  run: () => unknown
}
/**
 * The action buttons of the messages, by their `data-toast`. Kept beside the
 * messages, not in them: the queue passes a copy of each message's fields to
 * its snackbar, where anything but a prop or an attribute would not fit.
 */
const actions = new Map<number, ToastAction>()
let lastAction = 0

/** The action of a message that `ToastQueue` shows, if it has one. */
export function actionOf(item: unknown): ToastAction | undefined {
  if (!item || typeof item !== 'object' || !('data-toast' in item)) return undefined
  return actions.get(Number(item['data-toast']))
}

/** Subscribes to `notify`. Call once, at start-up. */
export function registerToast() {
  bus.on('notify', ({ severity, message, id, action }: Notification) => {
    const { color, timeout } = severities[severity]
    const t = looseT(i18next.t.bind(i18next))
    const text = renderMessage(message, t)
    const key = id ? `id:${id}` : `text:${text}`
    const item: ToastMessage = { text, color, timeout }
    keys.set(item, key)
    if (action) {
      const ref = ++lastAction
      actions.set(ref, { text: renderMessage(action.label, t), run: action.run })
      item['data-toast'] = ref
      item.onDismiss = () => actions.delete(ref)
    }
    // A message still waiting with the same key is replaced, not doubled. One
    // already on screen cannot be reached from here, so it stays until it goes.
    const index = toastState.queued.findIndex((queued) => keys.get(toRaw(queued)) === key)
    if (index >= 0) toastState.queued.splice(index, 1, item)[0]?.onDismiss?.()
    else toastState.queued.push(item)
  })
}
