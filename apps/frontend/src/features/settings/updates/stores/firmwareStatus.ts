import { ref, shallowRef, watch } from 'vue'
import { defineStore } from 'pinia'
import { msg, type Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import { readUpdateStatus, type UpdateStatus } from '../updateStatus'
import { useFirmwareJobStore } from './job'

/**
 * The result of the last update check (GET core/firmware/status, which only
 * reads it: the check itself is a firmware job of the job store).
 *
 * `load()` asks again every time, as the call is cheap and nothing else tells
 * whether the result is still there. While a job runs the old result is kept
 * (a check deletes the firewall's as it starts), and it is read again when the
 * job ends, however it ends: a check that did not get to the end has left no
 * result, which reads as `unchecked`, never as `current`. A failed read leaves
 * no status, and `error` says why.
 */
export const useFirmwareStatusStore = defineStore('settings/firmwareStatus', () => {
  const status = shallowRef<UpdateStatus | null>(null)
  const loading = ref(false)
  const error = ref<Message[] | null>(null)

  let latest = 0
  /** Someone has asked for the status: only then is it kept up to date, also after each job. */
  const tracked = ref(false)
  async function load() {
    tracked.value = true
    const call = ++latest
    loading.value = true
    try {
      const next = await readUpdateStatus()
      if (call !== latest) return
      // What a job has deleted does not replace what was held.
      if (!status.value || !jobRuns()) status.value = next
      error.value = null
    } catch (e) {
      if (call !== latest) return
      // What was held is not kept: it may be the result of a check that is gone.
      // While a job runs it is: the firewall may only be restarting its web server.
      if (!jobRuns()) status.value = null
      error.value = failure(e, msg('settings.updates.status.errors.load'))
    } finally {
      if (call === latest) loading.value = false
    }
  }

  const job = useFirmwareJobStore()
  const jobRuns = () => job.status === 'running' || job.status === 'rebooting'
  // A read that began before the job is out of date.
  watch(jobRuns, (runs) => {
    if (!runs) return
    latest++
    loading.value = false
  })
  // However a job ends, well, given up or lost: the result is read again. The
  // job store's own callbacks are not called for one that is given up.
  watch(
    () => job.busy,
    (busy, was) => {
      if (was && !busy && tracked.value) void load()
    }
  )

  return { status, loading, error, tracked, load }
})
