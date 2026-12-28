import type { Message } from '@shared/i18n/message'
import { bus } from '@/lib/bus'

// What a failed action of a store shows (an `actionSlice`, a service command,
// the apply of a settings form): its error on the page or drawer where it was
// started, else a toast. The components that show errors register here, through
// `useActionError` or `useFailureViewer`.

/** Whether a component shows the failure that `action` has just had. */
type Viewer = (action: object) => boolean

const viewers = new Set<Viewer>()

/** Registers a component that shows errors, until the returned function is called. */
export function addFailureViewer(viewer: Viewer): () => void {
  viewers.add(viewer)
  return () => viewers.delete(viewer)
}

/**
 * Notifies the failures that no component shows. Call once, at start-up. The
 * returned function ends it.
 */
export function registerActionFailures(): () => void {
  const onFailed = ({ action, message }: { action: object; message: Message[] }) => {
    if ([...viewers].some((shows) => shows(action))) return
    bus.emit('notify', { severity: 'danger', message })
  }
  bus.on('action:failed', onFailed)
  return () => bus.off('action:failed', onFailed)
}
