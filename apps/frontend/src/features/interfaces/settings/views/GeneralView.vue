<script setup lang="ts">
import { onMounted } from 'vue'
import SettingsFields from '@/features/app/components/form/SettingsFields.vue'
import type { SettingsModel } from '@/features/app/components/form/settingsLayout'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { generalFields } from '../fields'
import { useInterfaceSettingsStore } from '../stores/settings'

/** The General tab: hardware offloading. Apply saves and applies, as upstream's Apply. */
const { general: form } = useInterfaceSettingsStore()
onMounted(() => void form.load())

const model: SettingsModel = { fields: generalFields, textBase: 'interfaces.settings' }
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
        id-prefix="interface-settings"
        :submit-label="$t('common.apply')"
        :model="model"
      >
        <SettingsCard :title="$t('interfaces.settings.sections.general')">
          <SettingsFields />
        </SettingsCard>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
