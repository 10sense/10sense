import { defineStore } from 'pinia'
import { InterfacesLaggLaggItem } from '@shared/api/generated/rules/interfaces'
import { msg } from '@shared/i18n/message'
import { LaggSearchSchema } from '@shared/zod/interfaces/devices.dto'
import { deviceRecords, firstOf } from '../deviceRecords'
import { laggModel } from '../models'

export interface Lagg {
  id: string
  /** The device upstream numbers, e.g. `lagg0`. */
  device: string
  members: string[]
  protocol: string
  description: string
}

/** LAGG devices (LaggSettingsController). */
export const useLaggStore = defineStore('interfaces/devices/lagg', () =>
  deviceRecords<Lagg>({
    endpoints: {
      search: '/interfaces/lagg_settings/search_item',
      get: '/interfaces/lagg_settings/get_item',
      getOne: '/interfaces/lagg_settings/get_item/{uuid}',
      set: '/interfaces/lagg_settings/set_item/{uuid}',
      add: '/interfaces/lagg_settings/add_item',
      del: '/interfaces/lagg_settings/del_item/{uuids}',
      reconfigure: '/interfaces/lagg_settings/reconfigure',
    },
    node: 'lagg',
    model: laggModel,
    rules: InterfacesLaggLaggItem,
    check: { controller: 'lagg_settings', path: 'lagg', named: ['laggif'] },
    rows: (answer) =>
      LaggSearchSchema.parse(answer).rows.map((row) => ({
        id: row.uuid,
        device: row.laggif,
        members: (row['%members'] || row.members).split(',').filter(Boolean),
        protocol: row['%proto'] || row.proto,
        description: row.descr,
      })),
    describe: (form) => firstOf(form.descr, form.laggif, form.members),
    messages: {
      loadFailed: msg('interfaces.devices.lagg.errors.load'),
      load: msg('interfaces.devices.lagg.errors.load_one'),
      save: msg('interfaces.devices.lagg.errors.save'),
      rejected: msg('interfaces.devices.lagg.errors.rejected'),
      remove: (name) => msg('interfaces.devices.lagg.errors.remove', { name }),
      removed: (name) => msg('interfaces.devices.lagg.notify.removed', { name }),
      created: 'interfaces.devices.lagg.notify.created',
      saved: 'interfaces.devices.lagg.notify.saved',
      applied: 'interfaces.devices.lagg.applied',
    },
    applyId: 'lagg',
  })
)
