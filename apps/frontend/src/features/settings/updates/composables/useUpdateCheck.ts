import { computed, ref, watch } from 'vue'
import { useFirmwareJobStore } from '../stores/job'

/**
 * A Check for updates button: `check` starts the job, `checking` is true while
 * the job this button started runs, for its loader. A job started elsewhere
 * leaves `checking` false: the job store's `busy` says that one runs.
 */
export function useUpdateCheck() {
  const job = useFirmwareJobStore()
  const pressed = ref(false)
  watch(
    () => job.busy,
    (busy) => {
      if (!busy) pressed.value = false
    }
  )

  async function check() {
    pressed.value = true
    if (!(await job.start('check'))) pressed.value = false
  }

  const checking = computed(() => pressed.value && job.busy)

  return { check, checking }
}
