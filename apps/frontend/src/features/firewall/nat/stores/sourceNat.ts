import { computed } from 'vue'
import { defineStore } from 'pinia'
import { FirewallFilterSnatrulesRuleItem } from '@shared/api/generated/rules/firewall'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { saveOutcome, settingsFormSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { optionsOf, selectedOf, type Option } from '@shared/zod/common.dto'
import { SourceNatModeSchema } from '@shared/zod/firewall/nat.dto'
import { ruleListSlices } from '../../ruleList/ruleListSlices'
import { sourceNatSource } from '../../ruleList/sources'
import { sourceNatModel } from '../models'

export interface SourceNatModeForm {
  snat_mode: string
}

/**
 * Source NAT (SourceNatController): the rules that translate the source of
 * outbound traffic, and the mode that decides which are in force. The rules
 * listed follow the saved mode: generated ones (automatic), the configured
 * ones (advanced), both (hybrid), or none (disabled). A saved mode waits for
 * the apply, as upstream's Apply saves it first.
 */
export const useSourceNatStore = defineStore('firewall/nat/sourceNat', () => {
  const rules = ruleListSlices({
    endpoint: 'source_nat',
    path: 'snatrules.rule',
    fields: schemaFields(sourceNatModel),
    rules: FirewallFilterSnatrulesRuleItem,
    apply: sourceNatSource,
    exportName: 'source_nat.csv',
  })

  const mode = settingsFormSlice<SourceNatModeForm, Option[]>({
    errors: {
      load: msg('firewall.nat.source_nat.mode.errors.load'),
      save: msg('firewall.nat.source_nat.mode.errors.save'),
      rejected: msg('firewall.nat.source_nat.mode.errors.rejected'),
    },
    saved: 'firewall.nat.source_nat.mode.saved',
    id: 'settings:source_nat',
    apply: rules.apply,
    async read() {
      const { snat_mode } = SourceNatModeSchema.parse(await getJson('/firewall/source_nat/get'))
        .filter.general
      return { form: { snat_mode: selectedOf(snat_mode) }, options: optionsOf(snat_mode) }
    },
    async write({ snat_mode }) {
      const outcome = saveOutcome(
        await postJson('/firewall/source_nat/set', { filter: { general: { snat_mode } } }),
        'filter.general'
      )
      // The search lists the rules of the saved mode.
      if (outcome.saved) void rules.list.load()
      return outcome
    },
  })

  /** The saved mode, which the list follows; null until it is loaded. */
  const listedMode = computed(() => mode.saved?.snat_mode ?? null)

  return { ...rules, mode, listedMode }
})
