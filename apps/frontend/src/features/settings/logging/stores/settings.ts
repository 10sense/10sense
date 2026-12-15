import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { saveOutcome, settingsFormSlice } from '@/store/slices'
import { modelCheck } from '@/store/slices/modelRecord'
import { msg } from '@shared/i18n/message'
import { SyslogSettingsSchema } from '@shared/zod/settings/logging/settings.dto'
import { useSyslogServiceStore } from './service'

/** The fields of the card, and no others: see `settingsFormSlice`. */
export interface SyslogSettingsForm {
  loglocal: boolean
  maxpreserve: string
  maxfilesize: string
}

/** The fields as the firewall takes them, under `general`. */
const wire = ({ loglocal, maxpreserve, maxfilesize }: SyslogSettingsForm) => ({
  loglocal: loglocal ? '1' : '0',
  maxpreserve,
  maxfilesize,
})

const check = modelCheck({ module: 'syslog', controller: 'settings', path: 'general' })

/**
 * The settings of the logging on the firewall itself, `general` of
 * OPNsense\Syslog\Api\SettingsController. The model's `general.enabled` is on no
 * page, upstream's neither.
 *
 * Upstream bug: the model sets no minimum, so a negative number is accepted.
 */
export const useSyslogSettingsStore = defineStore('settings/logging/settings', () => {
  const service = useSyslogServiceStore()

  const settings = settingsFormSlice<SyslogSettingsForm>({
    errors: {
      load: msg('settings.logging.local.errors.load'),
      save: msg('settings.logging.local.errors.save'),
      rejected: msg('settings.logging.local.errors.rejected'),
    },
    saved: 'settings.logging.local.notify.saved',
    id: 'settings:syslog',
    async read() {
      const { general } = SyslogSettingsSchema.parse(await getJson('/syslog/settings/get')).syslog
      const { loglocal, maxpreserve, maxfilesize } = general
      return { form: { loglocal: loglocal === '1', maxpreserve, maxfilesize }, options: null }
    },
    async write(form) {
      return saveOutcome(
        await postJson('/syslog/settings/set', { syslog: { general: wire(form) } }),
        'syslog.general'
      )
    },
    verify: (form) => check(null, { general: wire(form) }),
    prefix: 'general',
    reconfigure: service.reconfigure,
    storageKey: '10sense.settings.logging.local.pending',
  })

  return { settings }
})
