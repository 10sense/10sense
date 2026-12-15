<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SystemSettingsTab from '../../components/SystemSettingsTab.vue'
import { useHardwareSettingsStore } from '../../stores/system/hardware'

// Hardware / Performance & power. The core API lacks these settings (legacy system_advanced_misc.php):
// the os-10sense plugin serves them.

const store = useHardwareSettingsStore()
const text = useFieldText('settings.hardware.performance')
</script>

<template>
  <SystemSettingsTab
    page="hardware"
    :tab="store.performance"
    id-prefix="hardware"
    :field-label="text.label"
  >
    <template #default="{ form, options, errors }">
      <SettingsCard :title="$t('settings.hardware.performance.sections.cryptography')">
        <MultiSelectField
          id="hardware-crypto_hardware"
          v-model="form.crypto_hardware"
          :options="options.crypto_hardware"
          :label="text.label('crypto_hardware')"
          :help="text.help('crypto_hardware')"
          :error="errors.crypto_hardware"
        />
      </SettingsCard>
      <SettingsCard :title="$t('settings.hardware.performance.sections.thermal_sensors')">
        <SelectField
          id="hardware-thermal_hardware"
          v-model="form.thermal_hardware"
          :options="options.thermal_hardware"
          :label="text.label('thermal_hardware')"
          :help="text.help('thermal_hardware')"
          :error="errors.thermal_hardware"
        />
      </SettingsCard>
      <SettingsCard :title="$t('settings.hardware.performance.sections.power_savings')">
        <CheckField
          id="hardware-powerd_enable"
          v-model="form.powerd_enable"
          :label="text.label('powerd_enable')"
          :help="text.help('powerd_enable')"
          :error="errors.powerd_enable"
        />
        <SelectField
          id="hardware-powerd_ac_mode"
          v-model="form.powerd_ac_mode"
          :options="options.powerd_ac_mode"
          :label="text.label('powerd_ac_mode')"
          :error="errors.powerd_ac_mode"
        />
        <SelectField
          id="hardware-powerd_battery_mode"
          v-model="form.powerd_battery_mode"
          :options="options.powerd_battery_mode"
          :label="text.label('powerd_battery_mode')"
          :error="errors.powerd_battery_mode"
        />
      </SettingsCard>
      <SettingsCard :title="$t('settings.hardware.performance.sections.system_sounds')">
        <CheckField
          id="hardware-disablebeep"
          v-model="form.disablebeep"
          :label="text.label('disablebeep')"
          :help="text.help('disablebeep')"
          :error="errors.disablebeep"
        />
      </SettingsCard>
    </template>
  </SystemSettingsTab>
</template>
