<script setup lang="ts">
import { onMounted } from 'vue'
import SettingsFields from '@/features/app/components/form/SettingsFields.vue'
import type { SettingsModel } from '@/features/app/components/form/settingsLayout'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { hostwatchFields } from '../fields'
import { useHostwatchSettingsStore } from '../stores/settings'

/** Host discovery's settings. Apply saves and applies them, as upstream's Apply. */
const { form } = useHostwatchSettingsStore()
onMounted(() => void form.load())

const model: SettingsModel = { fields: hostwatchFields, textBase: 'interfaces.hostwatch.settings' }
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
        id-prefix="hostwatch-settings"
        :submit-label="$t('common.apply')"
        :model="model"
      >
        <SettingsCard :title="$t('interfaces.hostwatch.settings.sections.general')">
          <SettingsFields />
        </SettingsCard>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
