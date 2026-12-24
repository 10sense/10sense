<script setup lang="ts">
import { onMounted } from 'vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsFields from '@/features/app/components/form/SettingsFields.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import SettingsPanel from '@/features/app/components/form/SettingsPanel.vue'
import type { SettingsModel } from '@/features/app/components/form/settingsLayout'
import TabPage from '@/features/app/components/TabPage.vue'
import { DnsmasqDnsmasqDefaults } from '@shared/api/generated/rules/dnsmasq'
import { settingsFields } from '../fields'
import { useDnsmasqSettingsStore } from '../stores/settings'

/** The general settings, a card per header of upstream's form. Saving applies. */
const { form } = useDnsmasqSettingsStore()
onMounted(() => void form.load())

const model: SettingsModel = {
  fields: settingsFields,
  textBase: 'services.dnsmasq.settings',
  defaults: DnsmasqDnsmasqDefaults,
}
</script>

<template>
  <TabPage
    :error="form.loadError"
    :retry="form.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        skeleton
        :form="form"
        :model="model"
        id-prefix="dnsmasq-settings"
      >
        <SettingsCard :title="$t('services.dnsmasq.settings.sections.general')">
          <SettingsFields :keys="['enable', 'interface', 'strictbind']" />
        </SettingsCard>

        <SettingsCard :title="$t('services.dnsmasq.settings.sections.dns')">
          <SettingsFields :keys="['port', 'dnssec', 'no_hosts', 'expand_hosts']" />
          <SettingsPanel
            :keys="['log_queries', 'dns_forward_max', 'cache_size', 'local_ttl', 'no_ident']"
          />
        </SettingsCard>

        <SettingsCard :title="$t('services.dnsmasq.settings.sections.dns_query_forwarding')">
          <SettingsFields
            :keys="['strict_order', 'domain_needed', 'no_resolv', 'no_private_reverse']"
          />
          <SettingsPanel :keys="['add_mac', 'add_subnet', 'strip_subnet']" />
        </SettingsCard>

        <SettingsCard :title="$t('services.dnsmasq.settings.sections.dhcp')">
          <SettingsFields
            :keys="[
              'dhcp.fqdn',
              'dhcp.domain',
              'dhcp.local',
              'dhcp.authoritative',
              'dhcp.reply_delay',
              'dhcp.default_fw_rules',
              'dhcp.enable_ra',
              'dhcp.nosync',
            ]"
          />
          <SettingsPanel
            :keys="[
              'dhcp.no_interface',
              'dhcp.lease_max',
              'dhcp.host_ping',
              'dhcp.log_dhcp',
              'dhcp.log_quiet',
            ]"
          />
        </SettingsCard>

        <SettingsCard :title="$t('services.dnsmasq.settings.sections.isc_kea_dhcp_legacy')">
          <SettingsFields :keys="['regdhcp', 'regdhcpdomain', 'regdhcpstatic', 'dhcpfirst']" />
        </SettingsCard>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
