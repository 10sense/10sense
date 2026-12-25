import { defineStore } from 'pinia'
import type { ParseKeys } from 'i18next'
import { getJson, postJson } from '@/lib/api'
import { dataSlice, modelSettingsSlice } from '@/store/slices'
import { UnboundUnbound } from '@shared/api/generated/rules/unbound'
import { msg, type Message } from '@shared/i18n/message'
import { NameserversSchema } from '@shared/zod/services/unbound.dto'
import type { ModelField } from '@/lib/model/wire'
import { defaultAclFields, forwardingFields, settingsFields } from '../fields'
import { useUnboundServiceStore } from './service'

interface FormTexts {
  load: Message
  save: Message
  rejected: Message
  saved: ParseKeys
}

/**
 * The settings of Unbound (SettingsController `get`/`set`), as three forms:
 * the Settings tab, and one setting each on Forwarding and Access lists. The
 * Settings tab applies all of Unbound's changes once saved, as upstream's
 * General page does; the other two only mark them pending, as upstream's
 * Forwarding and Access lists pages do, so they join the records' changes.
 */
export const useUnboundSettingsStore = defineStore('services/unbound/settings', () => {
  const service = useUnboundServiceStore()

  function form(id: string, fields: readonly ModelField[], texts: FormTexts, general = false) {
    return modelSettingsSlice({
      errors: { load: texts.load, save: texts.save, rejected: texts.rejected },
      saved: texts.saved,
      id,
      fields,
      node: 'unbound',
      get: () => getJson('/unbound/settings/get'),
      set: (body) => postJson('/unbound/settings/set', body),
      reconfigure: general ? () => service.reconfigure(true) : undefined,
      apply: general ? undefined : service.apply,
      rules: UnboundUnbound,
    })
  }

  const general = form(
    'settings:unbound',
    settingsFields,
    {
      load: msg('services.unbound.settings.errors.load'),
      save: msg('services.unbound.settings.errors.save'),
      rejected: msg('services.unbound.settings.errors.rejected'),
      saved: 'services.unbound.settings.saved',
    },
    true
  )

  const forwarding = form('settings:unbound-forwarding', forwardingFields, {
    load: msg('services.unbound.forwarding.settings.errors.load'),
    save: msg('services.unbound.forwarding.settings.errors.save'),
    rejected: msg('services.unbound.forwarding.settings.errors.rejected'),
    saved: 'services.unbound.forwarding.settings.saved',
  })

  const defaultAcl = form('settings:unbound-acl', defaultAclFields, {
    load: msg('services.unbound.acls.default.errors.load'),
    save: msg('services.unbound.acls.default.errors.save'),
    rejected: msg('services.unbound.acls.default.errors.rejected'),
    saved: 'services.unbound.acls.default.saved',
  })

  /** The system's nameservers, which "Use System Nameservers" forwards to; null when unknown. */
  const nameservers = dataSlice<string[] | null>({
    loadFailed: msg('services.unbound.forwarding.errors.nameservers'),
    async fetch() {
      const answer = NameserversSchema.parse(await getJson('/unbound/settings/get_nameservers'))
      return Array.isArray(answer) ? answer : null
    },
  })

  return { general, forwarding, defaultAcl, nameservers }
})
