import { defineStore } from 'pinia'
import { InterfacesLoopbackLoopbackItem } from '@shared/api/generated/rules/interfaces'
import { msg } from '@shared/i18n/message'
import { LoopbackSearchSchema } from '@shared/zod/interfaces/devices.dto'
import { deviceRecords } from '../deviceRecords'
import { loopbackModel } from '../models'

export interface Loopback {
  id: string
  /** `lo<number>`, as upstream's grid formats the device number. */
  device: string
  description: string
}

/** Loopback devices (LoopbackSettingsController). */
export const useLoopbackStore = defineStore('interfaces/devices/loopback', () =>
  deviceRecords<Loopback>({
    endpoints: {
      search: '/interfaces/loopback_settings/search_item',
      get: '/interfaces/loopback_settings/get_item',
      getOne: '/interfaces/loopback_settings/get_item/{uuid}',
      set: '/interfaces/loopback_settings/set_item/{uuid}',
      add: '/interfaces/loopback_settings/add_item',
      del: '/interfaces/loopback_settings/del_item/{uuid}',
      reconfigure: '/interfaces/loopback_settings/reconfigure',
    },
    node: 'loopback',
    model: loopbackModel,
    rules: InterfacesLoopbackLoopbackItem,
    check: { controller: 'loopback_settings', path: 'loopback' },
    rows: (answer) =>
      LoopbackSearchSchema.parse(answer).rows.map((row) => ({
        id: row.uuid,
        device: `lo${row.deviceId}`,
        description: row.description,
      })),
    describe: (form) => String(form.description || ''),
    messages: {
      loadFailed: msg('interfaces.devices.loopback.errors.load'),
      load: msg('interfaces.devices.loopback.errors.load_one'),
      save: msg('interfaces.devices.loopback.errors.save'),
      rejected: msg('interfaces.devices.loopback.errors.rejected'),
      remove: (name) => msg('interfaces.devices.loopback.errors.remove', { name }),
      removed: (name) => msg('interfaces.devices.loopback.notify.removed', { name }),
      created: 'interfaces.devices.loopback.notify.created',
      saved: 'interfaces.devices.loopback.notify.saved',
      applied: 'interfaces.devices.loopback.applied',
    },
    applyId: 'loopback',
  })
)
