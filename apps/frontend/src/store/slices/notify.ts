import type { ParseKeys } from 'i18next'
import { msg, type Message } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { notifyPending } from '@/lib/pendingNotice'

/** Outcome of one action run over several records. */
export interface Batch {
  /**
   * Catalog prefix of the entity's batch messages, e.g.
   * `routing.gateways.batch`. Per verb it needs `<verb>`, `<verb>_partial`
   * and, if records can already be in the requested state, `<verb>_already`.
   */
  keys: `${string}.batch`
  verb: 'removed' | 'enabled' | 'disabled'
  /** Names of the records the action changed. */
  changed: string[]
  /** Names of the records that already had the requested state. */
  unchanged?: string[]
  failed: number
}

/**
 * Catalog key of a batch message. Built from the caller's prefix and a closed
 * set of verbs, never from user data, so the cast is safe. The coverage test
 * uses it to check that they exist.
 */
export const batchKey = (
  keys: Batch['keys'],
  verb: Batch['verb'],
  suffix: '' | 'partial' | 'already'
) => `${keys}.${suffix ? `${verb}_${suffix}` : verb}` as ParseKeys

const batchMessage = (
  keys: Batch['keys'],
  verb: Batch['verb'],
  suffix: '' | 'partial' | 'already',
  params: Record<string, string | number>
) => msg(batchKey(keys, verb, suffix), params)

/**
 * Notifies the outcome. When everything failed it stays silent: the list shows
 * the error inline. The messages choose singular or plural themselves (ICU
 * `plural` on `count`); `name` is only meaningful when `count` is 1.
 */
export function notifyBatch({ keys, verb, changed, unchanged = [], failed }: Batch) {
  const succeeded = changed.length + unchanged.length
  if (succeeded === 0) return
  const emit = (severity: 'info' | 'warning', message: Message) =>
    bus.emit('notify', { severity, message })
  if (failed > 0) {
    emit(
      'warning',
      batchMessage(keys, verb, 'partial', { succeeded, total: succeeded + failed, failed })
    )
    return
  }
  if (unchanged.length > 0) {
    emit(
      'info',
      batchMessage(keys, verb, 'already', { count: unchanged.length, name: unchanged[0] ?? '' })
    )
  }
  if (changed.length > 0) {
    // The changes may be pending: then the pending-changes sheet shows it.
    notifyPending({
      severity: 'success',
      message: batchMessage(keys, verb, '', { count: changed.length, name: changed[0] ?? '' }),
    })
  }
}
