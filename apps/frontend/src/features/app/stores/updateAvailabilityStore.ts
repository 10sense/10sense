import { shallowRef, watch } from 'vue'
import { defineStore } from 'pinia'
import {
  NOTHING_AVAILABLE,
  readUpdateStatus,
  refreshReleaseList,
  updateAvailability,
  type UpdateAvailability,
} from '@/features/settings/updates/updateStatus'
import { useFirmwareJobStore } from '@/features/settings/updates/stores/job'

/**
 * How often the firewall's update status is read in the background (ms). Its
 * check result changes when a check runs (the firewall's cron job), its
 * release list once a day.
 */
export const UPDATE_AVAILABILITY_INTERVAL = 15 * 60_000

/**
 * What the firewall's update status offers, for the top bar (useUpdateAvailability
 * polls it from the app shell; multi-admin never creates this store). Reads
 * what Settings > Updates reads, through the same code, but keeps its own
 * copy: a background read never touches the Updates page's loading state.
 *
 * Quiet: a read that fails, or an answer that is not one, changes nothing.
 * What is available only changes when the firewall answers.
 *
 * As the Updates page's store: while a firmware job runs, what is available is kept (a
 * check deletes the firewall's result as it starts), and a read that began
 * before the job ended is out of date, so it changes nothing.
 *
 * The release list the status reads its `release` from is refreshed by the
 * firewall's update check and a daily cron job only, so it may be a day old.
 * When the first answer has nothing more to offer (`unchecked` or `none`), the
 * firewall is asked once to refresh it (it does so at most every 6 hours, whoever
 * asks), and the status is read again when it did. Quiet too, and not waited for.
 */
export const useUpdateAvailabilityStore = defineStore('updateAvailability', () => {
  const availability = shallowRef<UpdateAvailability>(NOTHING_AVAILABLE)

  /** A new number makes the reads in flight out of date. */
  let latest = 0
  /** A read under way: a second one waits for it instead of overlapping, while it is not out of date. */
  let running: { call: number; done: Promise<void> } | null = null
  /** Whether the release list has been asked for since the app started. */
  let releaseAsked = false

  const job = useFirmwareJobStore()
  const jobRuns = () => job.status === 'running' || job.status === 'rebooting'
  // Sync: a poll in the same tick as the job's start or end already counts as after it.
  watch(jobRuns, () => latest++, { flush: 'sync' })

  async function read(call: number) {
    try {
      // Neither waits through an outage nor starts one: the health module watches for those.
      const next = updateAvailability(await readUpdateStatus({ retry: false }))
      if (call === latest && !jobRuns()) {
        availability.value = next
        if (!releaseAsked) {
          releaseAsked = true
          if (next.kind === 'unchecked' || next.kind === 'none') void refreshRelease()
        }
      }
    } catch {
      // What was shown stays until the firewall answers.
    }
  }

  async function refreshRelease() {
    try {
      if ((await refreshReleaseList()) === 'fetched') await poll()
    } catch {
      // A firewall without the plugin, or one that did not answer: the daily list stays.
    }
  }

  /** Reads the firewall's update status once. */
  function poll(): Promise<void> {
    if (running?.call === latest) return running.done
    const call = latest
    const done = read(call).finally(() => {
      if (running?.call === call) running = null
    })
    running = { call, done }
    return done
  }

  return { availability, poll }
})
