import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import type { Option } from '@shared/zod/common.dto'
import {
  FirmwareOptionsSchema,
  FirmwareSettingsSchema,
  FirmwareSetSchema,
} from '@shared/zod/settings/updates/firmwareSettings.dto'
import { getJson, postJson } from '@/lib/api'
import { settingsFormSlice } from '@/store/slices'
import { useFirmwareInfoStore } from './firmwareInfo'

/**
 * The fields of the page, named as in the model. A save sends these and no
 * others: the firewall keeps what it is not sent (the plugin list).
 */
export interface FirmwareSettingsForm {
  /** URL of the mirror; empty for the default one. */
  mirror: string
  flavour: string
  /** Release type; empty for the community edition. */
  type: string
  /**
   * The subscription key, a secret: it lives in this form only, and no message or
   * log may hold it. Upstream refuses a key with a mirror that takes none, and
   * such a mirror without a key, so it must be editable next to the mirror.
   */
  subscription: string
  /** Always reboot after a successful update. */
  reboot: boolean
  /** Activate the auxiliary packages repository. */
  aux: boolean
}

export interface FirmwareSettingsOptions {
  mirrors: Option[]
  flavours: Option[]
  types: Option[]
}

const toOptions = (choices: Record<string, string>, current: string): Option[] => {
  const options = Object.entries(choices).map(([value, label]) => ({ value, label }))
  // A value the firewall holds but does not offer (a custom mirror) must stay
  // selectable, or saving would silently replace it. Shown as it is.
  const isCustom = current !== '' && !(current in choices)
  return isCustom ? [...options, { value: current, label: current }] : options
}

/** The firmware settings (OPNsense\Core\Api\FirmwareController `get`, `get_options`, `set`). */
export const useFirmwareSettingsStore = defineStore('settings/firmwareSettings', () => {
  const settings = settingsFormSlice<FirmwareSettingsForm, FirmwareSettingsOptions>({
    errors: {
      load: msg('settings.updates.settings.errors.load'),
      save: msg('settings.updates.settings.errors.save'),
      rejected: msg('settings.updates.settings.errors.rejected'),
    },
    saved: 'settings.updates.settings.notify.saved',
    id: 'settings:firmware',
    read: async () => {
      const [options, values] = await Promise.all([
        getJson('/core/firmware/get_options'),
        getJson('/core/firmware/get'),
      ])
      const { firmware } = FirmwareSettingsSchema.parse(values)
      const choices = FirmwareOptionsSchema.parse(options)
      return {
        form: { ...firmware, reboot: firmware.reboot === '1', aux: firmware.aux === '1' },
        options: {
          mirrors: toOptions(choices.mirrors, firmware.mirror),
          flavours: toOptions(choices.flavours, firmware.flavour),
          types: toOptions(choices.families, firmware.type),
        },
      }
    },
    write: async ({ mirror, flavour, type, subscription, reboot, aux }) => {
      const { status, status_msg = [] } = FirmwareSetSchema.parse(
        await postJson('/core/firmware/set', {
          firmware: {
            mirror,
            flavour,
            type,
            subscription: subscription.trim(),
            reboot: reboot ? '1' : '0',
            aux: aux ? '1' : '0',
          },
        })
      )
      const saved = status === 'ok'
      // The package lists come from the mirror: the one loaded is out of date. As
      // upstream's page does, but only if something shows it or is loading it.
      const info = useFirmwareInfoStore()
      if (saved && (info.isLoaded || info.loading)) void info.reload()
      // No field names: a rule of the model fails, and its sentence is all there is.
      return { saved, messages: [status_msg].flat(2) }
    },
  })
  return { settings }
})
