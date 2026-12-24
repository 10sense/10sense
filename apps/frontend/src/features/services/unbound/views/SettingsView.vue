<script setup lang="ts">
import { onMounted } from 'vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsFields from '@/features/app/components/form/SettingsFields.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import SettingsPanelCard from '@/features/app/components/form/SettingsPanelCard.vue'
import type { SettingsModel } from '@/features/app/components/form/settingsLayout'
import TabPage from '@/features/app/components/TabPage.vue'
import { UnboundUnboundDefaults } from '@shared/api/generated/rules/unbound'
import { settingsFields } from '../fields'
import { useUnboundSettingsStore } from '../stores/settings'

/**
 * Upstream's General and Advanced pages as one form: the cards of the latter
 * are closed at first. Saving applies (`reconfigure_general`).
 */
const { general: form } = useUnboundSettingsStore()
onMounted(() => void form.load())

const model: SettingsModel = {
  fields: settingsFields,
  textBase: 'services.unbound.settings',
  defaults: UnboundUnboundDefaults,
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
        id-prefix="unbound-settings"
        :submit-label="$t('common.apply')"
      >
        <SettingsCard :title="$t('services.unbound.settings.sections.general')">
          <SettingsFields
            :keys="[
              'general.enabled',
              'general.port',
              'general.active_interface',
              'general.outgoing_interface',
              'general.dnssec',
              'general.noregrecords',
              'general.txtsupport',
              'general.cacheflush',
              'general.safesearch',
              'general.safesearch_providers',
              'general.local_zone_type',
              'general.enable_wpad',
            ]"
          />
          <h3 class="text-body-large font-weight-semibold border-t pt-3 mt-2 mb-3">
            {{ $t('services.unbound.settings.groups.dhcp') }}
          </h3>
          <SettingsFields
            :keys="['general.regdhcp', 'general.regdhcpdomain', 'general.regdhcpstatic']"
          />
          <h3 class="text-body-large font-weight-semibold border-t pt-3 mt-2 mb-3">
            {{ $t('services.unbound.settings.groups.ipv6') }}
          </h3>
          <SettingsFields
            :keys="[
              'general.dns64',
              'general.dns64prefix',
              'general.noarecords',
              'general.noreglladdr6',
            ]"
          />
        </SettingsCard>

        <SettingsPanelCard
          :title="$t('services.unbound.settings.sections.advanced')"
          :keys="[
            'advanced.hideidentity',
            'advanced.hideversion',
            'advanced.prefetchkey',
            'advanced.dnssecstripped',
            'advanced.belownxdomain',
            'advanced.aggressivensec',
            'advanced.qnameminstrict',
            'advanced.outgoingnumtcp',
            'advanced.incomingnumtcp',
            'advanced.numqueriesperthread',
            'advanced.outgoingrange',
            'advanced.jostletimeout',
            'advanced.discardtimeout',
            'advanced.privatedomain',
            'advanced.privateaddress',
            'advanced.insecuredomain',
          ]"
        />

        <SettingsPanelCard
          :title="$t('services.unbound.settings.sections.serve_expired')"
          :keys="[
            'advanced.serveexpired',
            'advanced.serveexpiredreplyttl',
            'advanced.serveexpiredttl',
            'advanced.serveexpiredttlreset',
            'advanced.serveexpiredclienttimeout',
          ]"
        />

        <SettingsPanelCard
          :title="$t('services.unbound.settings.sections.logging')"
          :keys="[
            'advanced.extendedstatistics',
            'advanced.logqueries',
            'advanced.logreplies',
            'advanced.logtagqueryreply',
            'advanced.loglocalactions',
            'advanced.logservfail',
            'advanced.logverbosity',
            'advanced.valloglevel',
          ]"
        />

        <SettingsPanelCard
          :title="$t('services.unbound.settings.sections.cache')"
          :keys="[
            'advanced.prefetch',
            'advanced.unwantedreplythreshold',
            'advanced.msgcachesize',
            'advanced.rrsetcachesize',
            'advanced.cachemaxttl',
            'advanced.cachemaxnegativettl',
            'advanced.cacheminttl',
            'advanced.infrahostttl',
            'advanced.infrakeepprobing',
            'advanced.infracachenumhosts',
          ]"
        />
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
