import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { isAxiosError } from 'axios'
import { msg, type Message } from '@shared/i18n/message'
import { fieldErrors, optionsOf, type Option } from '@shared/zod/common.dto'
import { RestoreAreasSchema, RestoreResultSchema } from '@shared/zod/settings/backup/restore.dto'
import { getJson, postJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'
import { actionSlice } from '@/store/slices'

/** The firewall migrates the restored configuration before it answers. */
const RESTORE_TIMEOUT = 180_000

export interface RestoreOutcome {
  /** Only some areas were restored. */
  partial: boolean
  finished: boolean
  interfaceMismatch: boolean
  rebooting: boolean
  /** A reboot was asked for, but missing interfaces held it back. */
  rebootPostponed: boolean
}

/** Restoring a configuration (legacy diag_backup.php), through the os-10sense plugin. */
export const useRestoreStore = defineStore('settings/backup/restore', () => {
  /** The firewall does not have the os-10sense plugin. */
  const missing = ref(false)
  const areaOptions = ref<Option[]>([])
  const loadError = ref<Message[] | null>(null)

  const file = ref<File | null>(null)
  /** None means everything. */
  const areas = ref<string[]>([])
  const reboot = ref(true)
  const keepConsole = ref(true)
  const flushHistory = ref(true)
  const encrypted = ref(false)
  const password = ref('')
  const validations = ref<Record<string, string>>({})
  const outcome = ref<RestoreOutcome | null>(null)

  const partial = computed(() => areas.value.length > 0)
  // As upstream: the history is only flushed by default when everything is replaced.
  watch(partial, (some) => (flushHistory.value = !some))

  async function load() {
    outcome.value = null
    validations.value = {}
    loadError.value = null
    try {
      const answer = RestoreAreasSchema.parse(await getJson('/tensense/backup/areas'))
      areaOptions.value = optionsOf(answer.areas)
      missing.value = false
    } catch (error) {
      missing.value = isAxiosError(error) && error.response?.status === 404
      loadError.value = failure(error, msg('settings.backup.backups.restore.errors.load'))
    }
  }

  const restore = actionSlice<[]>({
    failed: msg('settings.backup.backups.restore.errors.run'),
    // Without an answer the configuration may have been replaced all the same.
    failure: (error, what) =>
      isAxiosError(error) && !error.response
        ? [msg('settings.backup.backups.restore.errors.unconfirmed')]
        : failure(error, what),
    async run() {
      validations.value = {}
      outcome.value = null
      const request = {
        content: file.value ? await file.value.text() : '',
        password: encrypted.value ? password.value : '',
        areas: areas.value.join(','),
        reboot: reboot.value ? '1' : '0',
        keep_console: keepConsole.value ? '1' : '0',
        flush_history: flushHistory.value ? '1' : '0',
      }
      const result = RestoreResultSchema.parse(
        await postJson('/tensense/backup/restore', { restore: request }, undefined, {
          timeout: RESTORE_TIMEOUT,
        })
      )
      if (result.result !== 'saved') {
        validations.value = fieldErrors(result, 'restore')
        return []
      }
      outcome.value = {
        partial: partial.value,
        finished: result.finished === '1',
        interfaceMismatch: result.interface_mismatch === '1',
        rebooting: result.rebooting === '1',
        rebootPostponed: reboot.value && result.interface_mismatch === '1',
      }
      if (outcome.value.rebooting) bus.emit('instance:reboot')
      // The next restore needs a fresh choice.
      file.value = null
      password.value = ''
    },
  })

  return {
    missing,
    areaOptions,
    loadError,
    file,
    areas,
    reboot,
    keepConsole,
    flushHistory,
    encrypted,
    password,
    validations,
    outcome,
    load,
    restore,
  }
})
