import { defineStore } from 'pinia'
import { ref } from 'vue'
import { postJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'
import { writeModel, type ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { actionSlice } from '@/store/slices'
import { msg, text, type Message } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { WirelessSearchSchema } from '@shared/zod/interfaces/devices.dto'
import { deviceRecords, firstOf } from '../deviceRecords'
import { wirelessModel, wirelessValidator } from '../models'

export interface WirelessDevice {
  id: string
  /** `<parent>_wlan<number>`, assigned by the firewall. */
  device: string
  /** The adapter, e.g. `ath0`. */
  parent: string
  mode: string
  ssid: string
  /** Holds the common settings: every device on its parent uses its radio settings. */
  common: boolean
  description: string
}

/** What `clone` copies: a device, with its values as saved. */
export interface CloneSource {
  id: string
  device: string
  form: ModelValues
}

/** The firewall's reasons for a refusal; none when it accepted. */
function refusal(answer: unknown): Message[] | null {
  const { result, validations } = SaveResultSchema.parse(answer)
  if (result === 'saved') return null
  return Object.values(validations ?? {})
    .flat()
    .map(text)
}

/** Wireless devices (WirelessSettingsController; the model's node is `clone`). */
export const useWirelessStore = defineStore('interfaces/devices/wireless', () => {
  const records = deviceRecords<WirelessDevice>({
    endpoints: {
      search: '/interfaces/wireless_settings/search_item',
      get: '/interfaces/wireless_settings/get_item',
      getOne: '/interfaces/wireless_settings/get_item/{uuid}',
      set: '/interfaces/wireless_settings/set_item/{uuid}',
      add: '/interfaces/wireless_settings/add_item',
      del: '/interfaces/wireless_settings/del_item/{uuids}',
      reconfigure: '/interfaces/wireless_settings/reconfigure',
    },
    node: 'wireless',
    model: wirelessModel,
    check: { controller: 'wireless_settings', path: 'clone' },
    validator: wirelessValidator,
    // `get` has no parent chosen when its adapter is gone: sent back, that would be a change.
    fixed: ['if'],
    rows: (answer) =>
      WirelessSearchSchema.parse(answer).rows.map((row) => ({
        id: row.uuid,
        device: row.cloneif,
        parent: row.if,
        mode: row['%mode'] || row.mode,
        ssid: row.ssid,
        common: row.use_common === '1',
        description: row.descr,
      })),
    describe: (form) => firstOf(form.cloneif, form.descr, form.ssid, form.if),
    messages: {
      loadFailed: msg('interfaces.wireless.devices.errors.load'),
      load: msg('interfaces.wireless.devices.errors.load_one'),
      save: msg('interfaces.wireless.devices.errors.save'),
      rejected: msg('interfaces.wireless.devices.errors.rejected'),
      remove: (name) => msg('interfaces.wireless.devices.errors.remove', { name }),
      removed: (name) => msg('interfaces.wireless.devices.notify.removed', { name }),
      created: 'interfaces.wireless.devices.notify.created',
      saved: 'interfaces.wireless.devices.notify.saved',
      applied: 'interfaces.wireless.devices.applied',
    },
    applyId: 'wireless',
  })

  /** The id of the device `clone` added last. */
  const cloned = ref<string | null>(null)

  /**
   * Hands the common settings of a parent from one device to another. A
   * device's own endpoint refuses either half, as it checks that exactly one has
   * them; the model's `set` changes both at once, and nothing else.
   */
  async function moveCommon(from: string, to: string): Promise<Message[] | null> {
    const failed = msg('interfaces.wireless.devices.errors.move_common')
    try {
      const reasons = refusal(
        await postJson('/interfaces/wireless_settings/set', {
          wireless: { clone: { [from]: { use_common: '0' }, [to]: { use_common: '1' } } },
        })
      )
      return reasons && [failed, ...reasons]
    } catch (error) {
      return failure(error, failed)
    }
  }

  /**
   * Adds a copy of a device on the same parent, named by the firewall, and moves
   * the common settings to it if asked. Once the copy is there it has
   * succeeded: that the settings then stay with the original is a warning.
   */
  const clone = actionSlice<[source: CloneSource, description: string, common: boolean]>({
    apply: records.apply,
    failed: ({ device }) => msg('interfaces.wireless.devices.errors.clone', { name: device }),
    done: ({ device }) => msg('interfaces.wireless.devices.notify.cloned', { name: device }),
    async run({ id, form }, description, common) {
      const values = { ...form, descr: description, use_common: false }
      const answer = await postJson('/interfaces/wireless_settings/add_item', {
        wireless: writeModel(values, schemaFields(wirelessModel)),
      })
      const reasons = refusal(answer)
      if (reasons) return reasons
      const { uuid } = answer as { uuid: string }
      cloned.value = uuid
      const kept = common ? await moveCommon(id, uuid) : null
      if (kept) bus.emit('notify', { severity: 'warning', message: kept })
      await records.list.load()
    },
  })

  return { ...records, clone, cloned }
})
