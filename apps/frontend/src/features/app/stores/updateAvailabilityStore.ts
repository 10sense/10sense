import { shallowRef, watch } from 'vue'
import { defineStore } from 'pinia'
import {
  NOTHING_AVAILABLE,
  readUpdateStatus,
  updateAvailability,
  type UpdateAvailability,
  type UpdateStatus,
} from '@/features/settings/updates/updateStatus'
import { useFirmwareJobStore } from '@/features/settings/updates/stores/job'
import { useFirmwareStatusStore } from '@/features/settings/updates/stores/firmwareStatus'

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
 */
export const useUpdateAvailabilityStore = defineStore('updateAvailability', () => {
  const availability = shallowRef<UpdateAvailability>(NOTHING_AVAILABLE)
  /** The version of OPNsense that is installed; empty while not known. */
  const installed = shallowRef('')

  function take(status: UpdateStatus) {
    availability.value = updateAvailability(status)
    installed.value = status.installed
  }

  /** A new number makes the reads in flight out of date. */
  let latest = 0
  /** A read under way: a second one waits for it instead of overlapping, while it is not out of date. */
  let running: { call: number; done: Promise<void> } | null = null

  const job = useFirmwareJobStore()
  const jobRuns = () => job.status === 'running' || job.status === 'rebooting'
  // Sync: a poll in the same tick as the job's start or end already counts as after it.
  watch(jobRuns, () => latest++, { flush: 'sync' })

  /**
   * What the Updates page's store reads is taken as it lands, instead of being
   * read again: it is the newer answer, so a background read under way is out of date.
   */
  const page = useFirmwareStatusStore()
  watch(
    () => page.status,
    (status) => {
      if (!status || jobRuns()) return
      latest++
      take(status)
    }
  )

  async function read(call: number) {
    try {
      const status = await readUpdateStatus()
      if (call === latest && !jobRuns()) take(status)
    } catch {
      // What was shown stays until the firewall answers.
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

  /** The Updates page's store reads the status after each job: no read of our own is needed then. */
  const pageTracks = () => page.tracked

  return { availability, installed, poll, pageTracks }
})
