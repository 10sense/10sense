<script setup lang="ts">
import { onMounted } from 'vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsFields from '@/features/app/components/form/SettingsFields.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import SettingsPanel from '@/features/app/components/form/SettingsPanel.vue'
import SettingsPanelCard from '@/features/app/components/form/SettingsPanelCard.vue'
import type { SettingsModel } from '@/features/app/components/form/settingsLayout'
import TabPage from '@/features/app/components/TabPage.vue'
import { MonitMonitDefaults } from '@shared/api/generated/rules/monit'
import { settingsFields, settingsHidden } from '../fields'
import { useMonitSettingsStore } from '../stores/settings'

/**
 * The general settings, a card per header of upstream's form. Apply saves and
 * applies them, with whatever else of Monit was pending, as upstream's Apply.
 */
const { form } = useMonitSettingsStore()
onMounted(() => void form.load())

const model: SettingsModel = {
  fields: settingsFields,
  textBase: 'services.monit.settings',
  hidden: settingsHidden,
  defaults: MonitMonitDefaults,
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
        id-prefix="monit-settings"
        :submit-label="$t('common.apply')"
      >
        <SettingsCard :title="$t('services.monit.settings.sections.general')">
          <SettingsFields
            :keys="[
              'general.enabled',
              'general.interval',
              'general.startdelay',
              'general.mailserver',
              'general.port',
              'general.username',
              'general.password',
              'general.ssl',
              'general.sslversion',
              'general.sslverify',
            ]"
          />
          <SettingsPanel
            :keys="[
              'general.logfile',
              'general.statefile',
              'general.eventqueuePath',
              'general.eventqueueSlots',
            ]"
          />
        </SettingsCard>

        <SettingsPanelCard
          :title="$t('services.monit.settings.sections.httpd')"
          :keys="[
            'general.httpdEnabled',
            'general.httpdUsername',
            'general.httpdPassword',
            'general.httpdPort',
            'general.httpdAllow',
            'general.mmonitUrl',
            'general.mmonitTimeout',
            'general.mmonitRegisterCredentials',
          ]"
        />
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
