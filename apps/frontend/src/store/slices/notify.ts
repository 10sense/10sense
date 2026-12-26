import type { ParseKeys } from 'i18next'
import { msg, type Message } from '@shared/i18n/message'
import { bus, type Notification } from '@/lib/bus'
import type { ApplySlice } from './apply'

/**
 * Tells that something was saved, removed or changed: a toast, and with `apply`
 * also a line in the changes that source has to apply.
 */
export function notifyDone(done: Notification, apply?: ApplySlice) {
  apply?.mark(done)
  bus.emit('notify', done)
}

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
  /** The source that the change leaves to apply: it lists the message too. */
  apply?: ApplySlice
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
 * the error inline. With `apply`, what changed is left pending in that source,
 * and its message is listed there too. The messages choose singular or plural
 * themselves (ICU `plural` on `count`); `name` is only meaningful when `count` is 1.
 */
export function notifyBatch({ keys, verb, changed, unchanged = [], failed, apply }: Batch) {
  const succeeded = changed.length + unchanged.length
  if (succeeded === 0) return
  const emit = (severity: 'info' | 'warning', message: Message) =>
    bus.emit('notify', { severity, message })
  if (failed > 0) {
    // What did change is pending all the same; only the warning says so.
    if (changed.length > 0) apply?.mark()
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
    notifyDone(
      {
        severity: 'success',
        message: batchMessage(keys, verb, '', { count: changed.length, name: changed[0] ?? '' }),
      },
      apply
    )
  }
}
