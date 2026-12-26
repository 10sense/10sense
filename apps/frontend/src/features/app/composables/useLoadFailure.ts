import { toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { Message } from '@shared/i18n/message'
import { isRefusal } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'

/** Why one source could not load; null while it has not failed. */
type LoadError = Message[] | null | undefined
/** One source's error, or a list with each source's. */
export type LoadErrors = LoadError | readonly LoadError[]

/** Whether each source's error is given: a message is a list too, but of objects. */
export const isList = (errors: LoadErrors): errors is readonly LoadError[] =>
  !!errors && errors.every((one) => !one || Array.isArray(one))

/** An outage is on: the app shell's overlay explains it, so no toast says it again. */
let outage = false
bus.on('api:unreachable', () => (outage = true))
bus.on('api:restored', () => (outage = false))
/** The plugin is missing: its overlay explains it until the reload (lib/api). */
let pluginMissing = false
bus.on('plugin:missing', () => (pluginMissing = true))

/**
 * What a page or drawer does with a failed load: an error toast when it fails,
 * one for each source that does.
 *
 * Reads that fail on the way to the firewall never get here: they wait for it
 * under the app shell's overlay and are sent again (lib/apiOutage). What gets
 * here is the firewall's own failure (an error message, an answer the schema
 * rejects). A missing privilege is no toast: the caller shows a `DeniedNotice`
 * in its place.
 */
export function useLoadFailure(errors: MaybeRefOrGetter<LoadErrors>) {
  watch(
    () => {
      const given = toValue(errors)
      const sources: readonly LoadError[] = isList(given) ? given : [given]
      return sources.map((error) => (error && !isRefusal(error) ? error : null))
    },
    (failed, before) => {
      if (outage || pluginMissing) return
      failed.forEach((message, source) => {
        // Once per failure, not per failed poll.
        if (message && !before?.[source]) {
          bus.emit('notify', { severity: 'danger', message })
        }
      })
    },
    { immediate: true }
  )
}
