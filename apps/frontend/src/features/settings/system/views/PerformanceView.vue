<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useHardwareSettingsStore } from '../stores/hardware'

// Hardware / Performance & power. The core API lacks these settings (legacy system_advanced_misc.php):
// the os-10sense plugin serves them.

const store = useHardwareSettingsStore()
onMounted(() => void store.performance.load())
</script>

<template>
  <TabPage
    :error="store.performance.loadError"
    :retry="store.performance.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.performance"
        id-prefix="hardware"
        text-base="settings.hardware.performance"
      >
        <template #default="{ bind }">
          <SettingsCard :title="$t('settings.hardware.performance.sections.cryptography')">
            <MultiSelectField v-bind="bind.multi('crypto_hardware')" />
          </SettingsCard>
          <SettingsCard :title="$t('settings.hardware.performance.sections.thermal_sensors')">
            <SelectField v-bind="bind.select('thermal_hardware')" />
          </SettingsCard>
          <SettingsCard :title="$t('settings.hardware.performance.sections.power_savings')">
            <CheckField v-bind="bind.check('powerd_enable')" />
            <SelectField v-bind="bind.select('powerd_ac_mode')" />
            <SelectField v-bind="bind.select('powerd_battery_mode')" />
          </SettingsCard>
          <SettingsCard :title="$t('settings.hardware.performance.sections.system_sounds')">
            <CheckField v-bind="bind.check('disablebeep')" />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
