<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { firewallPaths } from '../../paths'

// A new scrub rule, laid out as the legacy firewall_scrub_edit.php: empty and
// disabled, as the core API lacks it. The interfaces, networks and TOS values
// come from the firewall, so their lists are empty; the protocols are
// upstream's fixed ones (it adds those of /etc/protocols).

const { t } = useTranslation()

const protocols = [
  'any',
  'TCP',
  'UDP',
  'TCP/UDP',
  'ICMP',
  'ESP',
  'AH',
  'GRE',
  'IGMP',
  'PIM',
  'OSPF',
]
const protocolOptions = protocols.map((protocol) => ({
  value: protocol.toLowerCase(),
  label: protocol,
}))
const directionOptions = computed(() =>
  (['any', 'in', 'out'] as const).map((direction) => ({
    value: direction,
    label: t(`firewall.scrub_rule.directions.${direction}`),
  }))
)
const tosOptions = computed(() => [
  // Upstream's empty value: here a value of its own, which an empty form does not match.
  { value: 'unchanged', label: t('firewall.scrub_rule.fields.set_tos.unchanged') },
])
</script>

<template>
  <DetailDrawer
    :title="t('firewall.scrub_rule.new')"
    :close-to="firewallPaths.settingsNormalization"
  >
    <TabPage no-api>
      <SettingsCard :title="t('firewall.scrub_rule.sections.rule')">
        <CheckField
          id="scrub-rule-disabled"
          :model-value="false"
          :label="t('firewall.scrub_rule.fields.disabled.label')"
          :help="t('firewall.scrub_rule.fields.disabled.help')"
        />
        <MultiSelectField
          id="scrub-rule-interface"
          :model-value="[]"
          :label="t('firewall.scrub_rule.fields.interface.label')"
          :help="t('firewall.scrub_rule.fields.interface.help')"
          :options="[]"
        />
        <SelectField
          id="scrub-rule-direction"
          model-value=""
          :label="t('firewall.scrub_rule.fields.direction.label')"
          :options="directionOptions"
        />
        <SelectField
          id="scrub-rule-protocol"
          model-value=""
          :label="t('firewall.scrub_rule.fields.protocol.label')"
          :help="t('firewall.scrub_rule.fields.protocol.help')"
          :options="protocolOptions"
        />
        <CheckField
          id="scrub-rule-srcnot"
          :model-value="false"
          :label="t('firewall.scrub_rule.fields.srcnot.label')"
          :help="t('firewall.scrub_rule.fields.srcnot.help')"
        />
        <SelectField
          id="scrub-rule-src"
          model-value=""
          :label="t('firewall.scrub_rule.fields.src.label')"
          :options="[]"
        />
        <TextField
          id="scrub-rule-srcport"
          model-value=""
          :label="t('firewall.scrub_rule.fields.srcport.label')"
          :help="t('firewall.scrub_rule.fields.srcport.help')"
        />
        <CheckField
          id="scrub-rule-dstnot"
          :model-value="false"
          :label="t('firewall.scrub_rule.fields.dstnot.label')"
          :help="t('firewall.scrub_rule.fields.dstnot.help')"
        />
        <SelectField
          id="scrub-rule-dst"
          model-value=""
          :label="t('firewall.scrub_rule.fields.dst.label')"
          :options="[]"
        />
        <TextField
          id="scrub-rule-dstport"
          model-value=""
          :label="t('firewall.scrub_rule.fields.dstport.label')"
          :help="t('firewall.scrub_rule.fields.dstport.help')"
        />
        <TextField
          id="scrub-rule-descr"
          model-value=""
          :label="t('firewall.scrub_rule.fields.descr.label')"
          :help="t('firewall.scrub_rule.fields.descr.help')"
        />
      </SettingsCard>

      <SettingsCard :title="t('firewall.scrub_rule.sections.normalizations')">
        <CheckField
          id="scrub-rule-noscrub"
          :model-value="false"
          :label="t('firewall.scrub_rule.fields.noscrub.label')"
          :help="t('firewall.scrub_rule.fields.noscrub.help')"
        />
        <TextField
          id="scrub-rule-max-mss"
          model-value=""
          :label="t('firewall.scrub_rule.fields.max_mss.label')"
          :help="t('firewall.scrub_rule.fields.max_mss.help')"
        />
        <SelectField
          id="scrub-rule-set-tos"
          model-value=""
          :label="t('firewall.scrub_rule.fields.set_tos.label')"
          :options="tosOptions"
        />
        <TextField
          id="scrub-rule-min-ttl"
          model-value=""
          :label="t('firewall.scrub_rule.fields.min_ttl.label')"
          :help="t('firewall.scrub_rule.fields.min_ttl.help')"
        />
        <CheckField
          id="scrub-rule-no-df"
          :model-value="false"
          :label="t('firewall.scrub_rule.fields.no_df.label')"
          :help="t('firewall.scrub_rule.fields.no_df.help')"
        />
        <CheckField
          id="scrub-rule-random-id"
          :model-value="false"
          :label="t('firewall.scrub_rule.fields.random_id.label')"
          :help="t('firewall.scrub_rule.fields.random_id.help')"
        />
      </SettingsCard>
    </TabPage>
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
