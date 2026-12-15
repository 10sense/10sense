import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import {
  TrustSettingsSchema,
  type TrustSettings,
} from '@shared/zod/settings/certificates/trustSettings.dto'
import { getJson, postJson } from '@/lib/api'
import { saveOutcome, settingsFormSlice } from '@/store/slices'

/**
 * The fields of the page, named as in the model. A save sends these and no
 * others: the firewall keeps what it is not sent, such as the TLS constraints.
 */
export interface TrustSettingsForm {
  store_intermediate_certs: boolean
  fetch_crls: boolean
}

const toForm = (trust: TrustSettings): TrustSettingsForm => ({
  store_intermediate_certs: trust.store_intermediate_certs === '1',
  fetch_crls: trust.fetch_crls === '1',
})

const toFlag = (value: boolean) => (value ? '1' : '0')

const toWire = (form: TrustSettingsForm): Record<keyof TrustSettingsForm, string> => ({
  store_intermediate_certs: toFlag(form.store_intermediate_certs),
  fetch_crls: toFlag(form.fetch_crls),
})

/** The trust store's settings (OPNsense\Trust\Api\SettingsController). */
export const useTrustSettingsStore = defineStore('settings/trustSettings', () => {
  // TODO(live-validation): no live check yet. The settings are a single node, which the
  // plugin's `model/validate` does not accept (it answers a bare `failed`), so the slice has
  // no `verify`; see plans/live-validation-form-tabs.md, which covers this form tab.
  const settings = settingsFormSlice<TrustSettingsForm>({
    errors: {
      load: msg('settings.certificates.trust_store.errors.load'),
      save: msg('settings.certificates.trust_store.errors.save'),
      rejected: msg('settings.certificates.trust_store.errors.rejected'),
    },
    saved: 'settings.certificates.trust_store.notify.saved',
    id: 'settings:trust',
    read: async () => {
      const { trust } = TrustSettingsSchema.parse(await getJson('/trust/settings/get'))
      return { form: toForm(trust), options: null }
    },
    write: async (form) =>
      saveOutcome(await postJson('/trust/settings/set', { trust: toWire(form) }), 'trust'),
    reconfigure: () => postJson('/trust/settings/reconfigure'),
  })
  return { settings }
})
