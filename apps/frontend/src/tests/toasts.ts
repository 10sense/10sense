import { onTestFinished } from 'vitest'
import { registerActionFailures } from '@/features/app/actionFailures'
import { bus, type Notification } from '@/lib/bus'
import { rendered } from './messages'

/**
 * Records the toasts of the current test (`notify` on the bus), e.g. a failed
 * load that `useLoadFailure` reports, or a failed action that no component shows.
 * Call it before mounting.
 */
export function recordToasts() {
  const toasts: Notification[] = []
  const onNotify = (toast: Notification) => void toasts.push(toast)
  bus.on('notify', onNotify)
  onTestFinished(() => bus.off('notify', onNotify))
  onTestFinished(registerActionFailures())
  return {
    toasts,
    /** The error toasts, as the user reads them. */
    errors: () =>
      toasts
        .filter(({ severity }) => severity === 'danger')
        .map(({ message }) => rendered(message)),
  }
}
