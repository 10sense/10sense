<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import TabPage from '@/features/app/components/TabPage.vue'

// Advanced firewall settings, laid out as the legacy
// system_advanced_firewall.php, one card per section. The core API lacks it,
// so the tab is static.

const { t } = useTranslation()

const bogonOptions = computed(() =>
  (['monthly', 'weekly', 'daily'] as const).map((value) => ({
    value,
    label: t(`firewall.advanced.fields.bogonsinterval.options.${value}`),
  }))
)
const debugOptions = computed(() =>
  (['none', 'urgent', 'misc', 'loud'] as const).map((value) => ({
    value,
    label: t(`firewall.advanced.fields.pfdebug.options.${value}`),
  }))
)
// Upstream shows the values themselves.
const optimizationOptions = ['normal', 'high-latency', 'aggressive', 'conservative'].map(
  (value) => ({ value, label: value })
)
const syncookiesOptions = computed(() =>
  // Upstream's "never" is the empty value: here a value of its own, which an empty form does not match.
  (['never', 'always', 'adaptive'] as const).map((value) => ({
    value,
    label: t(`firewall.advanced.fields.syncookies.options.${value}`),
  }))
)
</script>

<template>
  <TabPage
    no-api
    save
  >
    <v-form-column class="default-form-width">
      <SettingsCard :title="t('firewall.advanced.sections.nat')">
        <CheckField
          id="advanced-natreflection"
          :model-value="false"
          :label="t('firewall.advanced.fields.natreflection.label')"
          :help="t('firewall.advanced.fields.natreflection.help')"
        />
        <CheckField
          id="advanced-enablebinatreflection"
          :model-value="false"
          :label="t('firewall.advanced.fields.enablebinatreflection.label')"
          :help="t('firewall.advanced.fields.enablebinatreflection.help')"
        />
        <CheckField
          id="advanced-enablenatreflectionhelper"
          :model-value="false"
          :label="t('firewall.advanced.fields.enablenatreflectionhelper.label')"
          :help="t('firewall.advanced.fields.enablenatreflectionhelper.help')"
        />
      </SettingsCard>

      <SettingsCard :title="t('firewall.advanced.sections.bogons')">
        <SelectField
          id="advanced-bogonsinterval"
          model-value=""
          :label="t('firewall.advanced.fields.bogonsinterval.label')"
          :help="t('firewall.advanced.fields.bogonsinterval.help')"
          :options="bogonOptions"
        />
      </SettingsCard>

      <SettingsCard :title="t('firewall.advanced.sections.gateway_monitoring')">
        <CheckField
          id="advanced-skip_rules_gw_down"
          :model-value="false"
          :label="t('firewall.advanced.fields.skip_rules_gw_down.label')"
          :help="t('firewall.advanced.fields.skip_rules_gw_down.help')"
        />
      </SettingsCard>

      <SettingsCard :title="t('firewall.advanced.sections.multi_wan')">
        <CheckField
          id="advanced-lb_use_sticky"
          :model-value="false"
          :label="t('firewall.advanced.fields.lb_use_sticky.label')"
          :help="t('firewall.advanced.fields.lb_use_sticky.help')"
        />
        <TextField
          id="advanced-srctrack"
          model-value=""
          :label="t('firewall.advanced.fields.srctrack.label')"
          :help="t('firewall.advanced.fields.srctrack.help')"
          inputmode="numeric"
        />
        <CheckField
          id="advanced-pf_share_forward"
          :model-value="false"
          :label="t('firewall.advanced.fields.pf_share_forward.label')"
          :help="t('firewall.advanced.fields.pf_share_forward.help')"
        />
        <CheckField
          id="advanced-pf_disable_force_gw"
          :model-value="false"
          :label="t('firewall.advanced.fields.pf_disable_force_gw.label')"
          :help="t('firewall.advanced.fields.pf_disable_force_gw.help')"
        />
      </SettingsCard>

      <SettingsCard :title="t('firewall.advanced.sections.schedules')">
        <CheckField
          id="advanced-schedule_states"
          :model-value="false"
          :label="t('firewall.advanced.fields.schedule_states.label')"
          :help="t('firewall.advanced.fields.schedule_states.help')"
        />
      </SettingsCard>

      <SettingsCard :title="t('firewall.advanced.sections.logging')">
        <CheckField
          id="advanced-logdefaultblock"
          :model-value="false"
          :label="t('firewall.advanced.fields.logdefaultblock.label')"
          :help="t('firewall.advanced.fields.logdefaultblock.help')"
        />
        <CheckField
          id="advanced-logdefaultpass"
          :model-value="false"
          :label="t('firewall.advanced.fields.logdefaultpass.label')"
          :help="t('firewall.advanced.fields.logdefaultpass.help')"
        />
        <CheckField
          id="advanced-logoutboundnat"
          :model-value="false"
          :label="t('firewall.advanced.fields.logoutboundnat.label')"
          :help="t('firewall.advanced.fields.logoutboundnat.help')"
        />
        <CheckField
          id="advanced-logbogons"
          :model-value="false"
          :label="t('firewall.advanced.fields.logbogons.label')"
          :help="t('firewall.advanced.fields.logbogons.help')"
        />
        <CheckField
          id="advanced-logprivatenets"
          :model-value="false"
          :label="t('firewall.advanced.fields.logprivatenets.label')"
          :help="t('firewall.advanced.fields.logprivatenets.help')"
        />
      </SettingsCard>

      <SettingsCard :title="t('firewall.advanced.sections.miscellaneous')">
        <CheckField
          id="advanced-keepcounters"
          :model-value="false"
          :label="t('firewall.advanced.fields.keepcounters.label')"
          :help="t('firewall.advanced.fields.keepcounters.help')"
        />
        <SelectField
          id="advanced-pfdebug"
          model-value=""
          :label="t('firewall.advanced.fields.pfdebug.label')"
          :help="t('firewall.advanced.fields.pfdebug.help')"
          :options="debugOptions"
        />
        <SelectField
          id="advanced-optimization"
          model-value=""
          :label="t('firewall.advanced.fields.optimization.label')"
          :help="t('firewall.advanced.fields.optimization.help')"
          :options="optimizationOptions"
        />
        <CheckField
          id="advanced-state-policy"
          :model-value="false"
          :label="t('firewall.advanced.fields.state_policy.label')"
          :help="t('firewall.advanced.fields.state_policy.help')"
        />
        <!-- Upstream links "source NAT" in the help to its page. -->
        <CheckField
          id="advanced-disablefilter"
          :model-value="false"
          :label="t('firewall.advanced.fields.disablefilter.label')"
          :help="t('firewall.advanced.fields.disablefilter.help')"
        />
        <TextField
          id="advanced-adaptivestart"
          model-value=""
          :label="t('firewall.advanced.fields.adaptivestart.label')"
          :help="t('firewall.advanced.fields.adaptivestart.help')"
          inputmode="numeric"
        />
        <TextField
          id="advanced-adaptiveend"
          model-value=""
          :label="t('firewall.advanced.fields.adaptiveend.label')"
          :help="t('firewall.advanced.fields.adaptiveend.help')"
          inputmode="numeric"
        />
        <!-- Here and for table entries, upstream's help ends with the system's default size,
             which a static tab cannot know. -->
        <TextField
          id="advanced-maximumstates"
          model-value=""
          :label="t('firewall.advanced.fields.maximumstates.label')"
          :help="t('firewall.advanced.fields.maximumstates.help')"
          inputmode="numeric"
        />
        <TextField
          id="advanced-maximumfrags"
          model-value=""
          :label="t('firewall.advanced.fields.maximumfrags.label')"
          :help="t('firewall.advanced.fields.maximumfrags.help')"
          inputmode="numeric"
        />
        <TextField
          id="advanced-maximumtableentries"
          model-value=""
          :label="t('firewall.advanced.fields.maximumtableentries.label')"
          :help="t('firewall.advanced.fields.maximumtableentries.help')"
          inputmode="numeric"
        />
        <CheckField
          id="advanced-bypassstaticroutes"
          :model-value="false"
          :label="t('firewall.advanced.fields.bypassstaticroutes.label')"
          :help="t('firewall.advanced.fields.bypassstaticroutes.help')"
        />
        <CheckField
          id="advanced-disablereplyto"
          :model-value="false"
          :label="t('firewall.advanced.fields.disablereplyto.label')"
          :help="t('firewall.advanced.fields.disablereplyto.help')"
        />
        <!-- Upstream's help names the interface the rule is on: LAN, or WAN without one. -->
        <CheckField
          id="advanced-noantilockout"
          :model-value="false"
          :label="t('firewall.advanced.fields.noantilockout.label')"
          :help="t('firewall.advanced.fields.noantilockout.help')"
        />
        <CheckField
          id="advanced-no_ipv6_rfc4890_req"
          :model-value="false"
          :label="t('firewall.advanced.fields.no_ipv6_rfc4890_req.label')"
          :help="t('firewall.advanced.fields.no_ipv6_rfc4890_req.help')"
        />
        <CheckField
          id="advanced-no_port0_block"
          :model-value="false"
          :label="t('firewall.advanced.fields.no_port0_block.label')"
          :help="t('firewall.advanced.fields.no_port0_block.help')"
        />
        <CheckField
          id="advanced-no_sshlockout"
          :model-value="false"
          :label="t('firewall.advanced.fields.no_sshlockout.label')"
          :help="t('firewall.advanced.fields.no_sshlockout.help')"
        />
        <CheckField
          id="advanced-no_virusprot"
          :model-value="false"
          :label="t('firewall.advanced.fields.no_virusprot.label')"
          :help="t('firewall.advanced.fields.no_virusprot.help')"
        />
        <TextField
          id="advanced-aliasesresolveinterval"
          model-value=""
          :label="t('firewall.advanced.fields.aliasesresolveinterval.label')"
          :help="t('firewall.advanced.fields.aliasesresolveinterval.help')"
          inputmode="numeric"
        />
        <CheckField
          id="advanced-checkaliasesurlcert"
          :model-value="false"
          :label="t('firewall.advanced.fields.checkaliasesurlcert.label')"
          :help="t('firewall.advanced.fields.checkaliasesurlcert.help')"
        />
      </SettingsCard>

      <SettingsCard :title="t('firewall.advanced.sections.anti_ddos')">
        <SelectField
          id="advanced-syncookies"
          model-value=""
          :label="t('firewall.advanced.fields.syncookies.label')"
          :help="t('firewall.advanced.fields.syncookies.help')"
          :options="syncookiesOptions"
        />
        <TextField
          id="advanced-syncookies_adaptstart"
          model-value=""
          :label="t('firewall.advanced.fields.syncookies_adaptstart.label')"
          inputmode="numeric"
        />
        <TextField
          id="advanced-syncookies_adaptend"
          model-value=""
          :label="t('firewall.advanced.fields.syncookies_adaptend.label')"
          inputmode="numeric"
        />
      </SettingsCard>
    </v-form-column>
  </TabPage>
</template>
