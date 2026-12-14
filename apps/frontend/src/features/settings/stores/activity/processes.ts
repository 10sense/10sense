import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { ActivitySchema } from '@shared/zod/settings/activity/processes.dto'

/** One thread of `top`. Every value is the firewall's text, shown as it is. */
export interface ThreadRow {
  /** The thread id (`THR`): the only value that is unique, as a PID repeats for each thread. */
  id: string
  pid: string
  user: string
  /** "98.20%". */
  cpu: string
  command: string
  priority: string
  nice: string
  size: string
  resident: string
  state: string
  core: string
  time: string
}

/**
 * The running threads (OPNsense\Diagnostics\Api\ActivityController,
 * `get_activity`). Read only; the call takes about two seconds, so it runs on
 * request only and a reload keeps the rows on screen.
 *
 * Order: the firewall's own, which is `top`'s default, by CPU use, highest
 * first (checked on the whole capture). Sorting again would only add a second
 * opinion on ties.
 */
export const useProcessesStore = defineStore('settings/activity/processes', () => {
  /** The list has loaded at least once. */
  const isLoaded = ref(false)
  /** The summary lines of `top`, from the same call as the rows. */
  const summary = ref<string[]>([])

  let latest = 0
  const list = listSlice<ThreadRow>({
    loadFailed: msg('settings.activity.processes.errors.load'),
    async fetch() {
      const call = ++latest
      const { headers, details } = ActivitySchema.parse(
        await getJson('/diagnostics/activity/get_activity')
      )
      const rows = new Map<string, ThreadRow>()
      for (const thread of details) {
        // A thread id is unique in `top`; should one repeat, the first stands.
        if (rows.has(thread.THR)) continue
        // Frozen: a few hundred rows that are only replaced as a whole need no deep reactivity.
        rows.set(
          thread.THR,
          Object.freeze({
            id: thread.THR,
            pid: thread.PID,
            user: thread.USERNAME,
            cpu: thread.WCPU,
            command: thread.COMMAND,
            priority: thread.PRI,
            nice: thread.NICE,
            size: thread.SIZE,
            resident: thread.RES,
            state: thread.STATE,
            core: thread.C,
            time: thread.TIME,
          })
        )
      }
      // The slice drops the rows of a call that is not the newest; so do the lines.
      if (call === latest) {
        summary.value = headers
        isLoaded.value = true
      }
      return [...rows.values()]
    },
  })

  return { list, summary, isLoaded }
})
