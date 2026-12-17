import { bus, type Notification, type PendingNotice } from '@/lib/bus'

/**
 * Notifies about changes that are, or were, to be applied: a save that left
 * them pending, or how applying them went. It is an event for the app shell,
 * which lists it with the pending changes; without a shell to handle it, it is
 * a toast, so it is never lost.
 */
export function notifyPending(
  notification: Notification,
  kind: PendingNotice['kind'] = 'saved'
): void {
  if (bus.all.get('pending:notice')?.length) bus.emit('pending:notice', { kind, notification })
  else bus.emit('notify', notification)
}

/**
 * For the app shell: handles `pending:notice`, pushing it into the store, or
 * making it a toast while nothing is pending. While it is mounted.
 */
export function handlePendingNotices(push: (notice: PendingNotice) => Promise<boolean>) {
  const onNotice = async (notice: PendingNotice) => {
    if (!(await push(notice))) bus.emit('notify', notice.notification)
  }
  bus.on('pending:notice', onNotice)
  return () => bus.off('pending:notice', onNotice)
}
