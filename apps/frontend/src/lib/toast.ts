import type { App } from 'vue'
import Toast, { POSITION, TYPE, useToast, type PluginOptions } from 'vue-toastification'
import { i18next } from '@shared/i18n'
import { looseT, renderMessage } from '@shared/i18n/message'
import { bus, type Notification } from './bus'

// Toasts. Stores emit `notify` on the bus; this file is the only one that knows
// the toast library.

const TIMEOUT = 5000

/** Read when the toast is created, so it is in the active language. */
const closeLabel = () => i18next.t('app.toast.dismiss')

export const toastOptions = {
  position: POSITION.TOP_RIGHT,
  timeout: TIMEOUT,
  closeOnClick: false,
  pauseOnFocusLoss: true,
  pauseOnHover: true,
  // Swipe-to-dismiss has no keyboard equivalent (WCAG 2.5.7).
  draggable: false,
  draggablePercent: 0.6,
  showCloseButtonOnHover: false,
  hideProgressBar: true,
  closeButton: 'button',
  icon: true,
  rtl: false,
  maxToasts: 5,
  newestOnTop: true,
  transition: 'Vue-Toastification__fade',
  toastClassName: 'tensense-toast',
  containerClassName: 'tensense-toast-container',
  accessibility: { toastRole: 'status', closeButtonLabel: closeLabel() },
  shareAppContext: true,
} satisfies PluginOptions

/** Errors and warnings stay until dismissed. */
const severities = {
  success: { type: TYPE.SUCCESS, timeout: TIMEOUT, role: 'status' },
  info: { type: TYPE.INFO, timeout: TIMEOUT, role: 'status' },
  warning: { type: TYPE.WARNING, timeout: false, role: 'status' },
  danger: { type: TYPE.ERROR, timeout: false, role: 'alert' },
} as const

export function registerToast(app: App) {
  // A copy: the plugin overwrites `shareAppContext` with the app.
  app.use(Toast, { ...toastOptions })
  const toast = useToast()

  /** The toasts on screen, by notification id or, without one, by text. */
  const shown = new Map<string, ReturnType<typeof toast>>()

  bus.on('notify', ({ severity, message, id }: Notification) => {
    const { type, timeout, role } = severities[severity]
    const content = renderMessage(message, looseT(i18next.t.bind(i18next)))
    const key = id ? `id:${id}` : `text:${content}`
    // Replaced by a new element rather than updated: screen readers don't
    // announce a text that stays the same.
    const previous = shown.get(key)
    if (previous !== undefined) toast.dismiss(previous)
    const current = toast(content, {
      type,
      timeout,
      accessibility: { toastRole: role, closeButtonLabel: closeLabel() },
      onClose: () => shown.delete(key),
    })
    shown.set(key, current)
  })
}
