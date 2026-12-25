import { defineStore } from 'pinia'
import { InterfacesTapTapItem } from '@shared/api/generated/rules/interfaces'
import { msg } from '@shared/i18n/message'
import { TapSearchSchema } from '@shared/zod/interfaces/devices.dto'
import { deviceRecords } from '../deviceRecords'
import { tapModel } from '../models'

export interface Tap {
  id: string
  /** `tap<number>`. */
  device: string
  description: string
}

/** TAP devices (TapSettingsController). */
export const useTapStore = defineStore('interfaces/devices/tap', () =>
  deviceRecords<Tap>({
    endpoints: {
      search: '/interfaces/tap_settings/search_item',
      get: '/interfaces/tap_settings/get_item',
      getOne: '/interfaces/tap_settings/get_item/{uuid}',
      set: '/interfaces/tap_settings/set_item/{uuid}',
      add: '/interfaces/tap_settings/add_item',
      del: '/interfaces/tap_settings/del_item/{uuid}',
      reconfigure: '/interfaces/tap_settings/reconfigure',
    },
    node: 'tap',
    model: tapModel,
    rules: InterfacesTapTapItem,
    check: { controller: 'tap_settings', path: 'tap' },
    rows: (answer) =>
      TapSearchSchema.parse(answer).rows.map((row) => ({
        id: row.uuid,
        device: row.deviceName || `tap${row.deviceId}`,
        description: row.description,
      })),
    describe: (form) => String(form.description || ''),
    messages: {
      loadFailed: msg('interfaces.devices.tap.errors.load'),
      load: msg('interfaces.devices.tap.errors.load_one'),
      save: msg('interfaces.devices.tap.errors.save'),
      rejected: msg('interfaces.devices.tap.errors.rejected'),
      remove: (name) => msg('interfaces.devices.tap.errors.remove', { name }),
      removed: (name) => msg('interfaces.devices.tap.notify.removed', { name }),
      created: 'interfaces.devices.tap.notify.created',
      saved: 'interfaces.devices.tap.notify.saved',
      applied: 'interfaces.devices.tap.applied',
    },
    applyId: 'tap',
  })
)
