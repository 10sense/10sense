<script setup lang="ts">
import { onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import { fieldKey } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsFields from '@/features/app/components/form/SettingsFields.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import SettingsPanel from '@/features/app/components/form/SettingsPanel.vue'
import type { SettingsModel } from '@/features/app/components/form/settingsLayout'
import TabPage from '@/features/app/components/TabPage.vue'
import { IDSIDSDefaults } from '@shared/api/generated/rules/ids'
import { settingsFields, settingsHidden } from '../fields'
import { useIdsSettingsStore } from '../stores/settings'

/**
 * The general settings, a card per header of upstream's form. Apply saves and
 * applies them, with whatever rule changes were pending, as upstream's Apply.
 */
const { form } = useIdsSettingsStore()
const { t } = useTranslation()
onMounted(() => void form.load())

const model: SettingsModel = {
  fields: settingsFields,
  textBase: 'services.intrusion_detection.settings',
  hidden: settingsHidden,
  defaults: IDSIDSDefaults,
}
const fieldLabel = (field: string) => t(fieldKey(model.textBase, field, 'label'))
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
        id-prefix="ids-settings"
        :submit-label="$t('common.apply')"
        :field-label="fieldLabel"
      >
        <SettingsCard :title="$t('services.intrusion_detection.settings.sections.general')">
          <SettingsFields
            :keys="[
              'general.enabled',
              'general.mode',
              'general.promisc',
              'general.interfaces',
              'general.divert_listeners',
            ]"
          />
        </SettingsCard>

        <SettingsCard :title="$t('services.intrusion_detection.settings.sections.detection')">
          <SettingsFields :keys="['general.MPMAlgo']" />
          <SettingsPanel
            :keys="[
              'general.detect.Profile',
              'general.detect.toclient_groups',
              'general.detect.toserver_groups',
              'general.homenet',
              'general.defaultPacketSize',
            ]"
          />
        </SettingsCard>

        <SettingsCard :title="$t('services.intrusion_detection.settings.sections.logging')">
          <SettingsFields
            :keys="[
              'general.syslog',
              'general.syslog_eve',
              'general.AlertLogrotate',
              'general.AlertSaveLogs',
            ]"
          />
          <SettingsPanel
            :keys="[
              'general.verbosity',
              'general.LogPayload',
              'general.eveLog.http.enable',
              'general.eveLog.http.extended',
              'general.eveLog.http.dumpAllHeaders',
              'general.eveLog.tls.enable',
              'general.eveLog.tls.extended',
              'general.eveLog.tls.sessionResumption',
              'general.eveLog.tls.custom',
              'general.eveLog.quic.enable',
            ]"
          />
        </SettingsCard>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
