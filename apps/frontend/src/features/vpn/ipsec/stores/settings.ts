import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { downloadFailure, saveText } from '@/lib/download'
import {
  groupFields,
  nodeOf,
  readModel,
  writeModel,
  type ModelOptions,
  type ModelValues,
} from '@/lib/modelForm'
import { modelValidator } from '@/features/app/validation/formValidator'
import { actionSlice, saveOutcome, settingsFormSlice } from '@/store/slices'
import { IPsecIPsec } from '@shared/api/generated/rules/ipsec'
import { msg, text } from '@shared/i18n/message'
import { SwanctlFileSchema } from '@shared/zod/vpn/ipsec.dto'
import { settingsGroups } from '../fields'
import { useIpsecServiceStore } from './service'

const fields = groupFields(settingsGroups)

/** `swanctl.conf_20261219-101500.txt`, as upstream names the download. */
function swanctlName(now = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `swanctl.conf_${date}-${time}.txt`
}

/**
 * IPsec's general and charon settings (SettingsController `get`/`set`). As the
 * other IPsec tabs, a save waits for IPsec's Apply.
 */
export const useIpsecSettingsStore = defineStore('vpn/ipsec/settings', () => {
  const form = settingsFormSlice<ModelValues, ModelOptions>({
    errors: {
      load: msg('vpn.ipsec_settings.errors.load'),
      save: msg('vpn.ipsec_settings.errors.save'),
      rejected: msg('vpn.ipsec_settings.errors.rejected'),
    },
    saved: 'vpn.ipsec_settings.saved',
    apply: useIpsecServiceStore().apply,
    id: 'settings:ipsec',
    async read() {
      const node = nodeOf(await getJson('/ipsec/settings/get'), 'ipsec')
      const { values, options } = readModel(node, fields)
      return { form: values, options }
    },
    async write(values) {
      return saveOutcome(
        await postJson('/ipsec/settings/set', { ipsec: writeModel(values, fields) }),
        'ipsec'
      )
    },
    validator: modelValidator(fields, IPsecIPsec),
  })

  /** Saves the swanctl.conf the firewall generated: keys and secrets included. */
  const swanctl = actionSlice({
    failed: msg('vpn.ipsec_settings.swanctl.errors.download'),
    failure: downloadFailure,
    async run() {
      const answer = SwanctlFileSchema.parse(await getJson('/ipsec/connections/swanctl'))
      if (answer.status !== 'success') return answer.message ? [text(answer.message)] : []
      saveText(answer.content ?? '', swanctlName())
    },
  })

  return { form, swanctl }
})
