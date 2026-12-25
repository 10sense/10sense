<script setup lang="ts">
import { onMounted } from 'vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsFields from '@/features/app/components/form/SettingsFields.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import SettingsPanel from '@/features/app/components/form/SettingsPanel.vue'
import type { SettingsModel } from '@/features/app/components/form/settingsLayout'
import TabPage from '@/features/app/components/TabPage.vue'
import { KeaKeaDhcpv6Defaults } from '@shared/api/generated/rules/kea'
import { settingsFields, settingsHidden } from '../fields'
import { useKeaDhcpv6SettingsStore } from '../stores/settings'

/**
 * The DHCPv6 settings, a card per header of upstream's form. With "Manual
 * config" on, only the Service card shows, as upstream hides the rest. Saving
 * applies.
 */
const { form } = useKeaDhcpv6SettingsStore()
onMounted(() => void form.load())

const model: SettingsModel = {
  fields: settingsFields,
  textBase: 'services.kea.dhcpv6.settings',
  hidden: settingsHidden,
  defaults: KeaKeaDhcpv6Defaults,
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
        id-prefix="kea6-settings"
      >
        <template #default="{ form: values }">
          <SettingsCard :title="$t('services.kea.dhcpv6.settings.sections.service')">
            <SettingsFields :keys="['general.enabled', 'general.manual_config']" />
          </SettingsCard>

          <!-- Their fields are hidden then (`settingsHidden`): no cards without fields. -->
          <template v-if="values['general.manual_config'] !== true">
            <SettingsCard :title="$t('services.kea.dhcpv6.settings.sections.general')">
              <SettingsFields
                :keys="[
                  'general.interfaces',
                  'general.valid_lifetime',
                  'general.mac_sources',
                  'general.fwrules',
                ]"
              />
              <SettingsPanel
                :keys="[
                  'general.service_sockets_max_retries',
                  'general.service_sockets_retry_wait_time',
                  'general.decline_probation_period',
                ]"
              />
            </SettingsCard>

            <SettingsCard :title="$t('services.kea.dhcpv6.settings.sections.lease_expiration')">
              <SettingsFields
                :keys="['lexpire.hold_reclaimed_time', 'lexpire.reclaim_timer_wait_time']"
              />
              <SettingsPanel
                :keys="[
                  'lexpire.flush_reclaimed_timer_wait_time',
                  'lexpire.max_reclaim_time',
                  'lexpire.max_reclaim_leases',
                  'lexpire.unwarned_reclaim_cycles',
                ]"
              />
            </SettingsCard>

            <SettingsCard :title="$t('services.kea.dhcpv6.settings.sections.high_availability')">
              <SettingsFields
                :keys="['ha.enabled', 'ha.this_server_name', 'ha.max_unacked_clients']"
              />
            </SettingsCard>
          </template>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
