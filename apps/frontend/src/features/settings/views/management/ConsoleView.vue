<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SystemSettingsTab from '../../components/SystemSettingsTab.vue'
import { useManagementSettingsStore } from '../../stores/system/management'

// Management access / Console. The core API lacks these settings (legacy system_advanced_admin.php):
// the os-10sense plugin serves them.

const store = useManagementSettingsStore()
const text = useFieldText('settings.management.console')
</script>

<template>
  <SystemSettingsTab
    page="management"
    :tab="store.console"
    id-prefix="management"
    :field-label="text.label"
  >
    <template #default="{ form, options, errors }">
      <SettingsCard :title="$t('settings.management.console.sections.console')">
        <SelectField
          id="management-primaryconsole"
          v-model="form.primaryconsole"
          :options="options.primaryconsole"
          :label="text.label('primaryconsole')"
          :help="text.help('primaryconsole')"
          :error="errors.primaryconsole"
        />
        <SelectField
          id="management-secondaryconsole"
          v-model="form.secondaryconsole"
          :options="options.secondaryconsole"
          :label="text.label('secondaryconsole')"
          :help="text.help('secondaryconsole')"
          :error="errors.secondaryconsole"
        />
        <SelectField
          id="management-serialspeed"
          v-model="form.serialspeed"
          :options="options.serialspeed"
          :label="text.label('serialspeed')"
          :help="text.help('serialspeed')"
          :error="errors.serialspeed"
        />
        <CheckField
          id="management-serialusb"
          v-model="form.serialusb"
          :label="text.label('serialusb')"
          :help="text.help('serialusb')"
          :error="errors.serialusb"
        />
        <CheckField
          id="management-console_menu_password"
          v-model="form.console_menu_password"
          :label="text.label('console_menu_password')"
          :error="errors.console_menu_password"
        />
      </SettingsCard>
      <SettingsCard :title="$t('settings.management.console.sections.shell')">
        <TextField
          id="management-autologout"
          v-model="form.autologout"
          :label="text.label('autologout')"
          :help="text.help('autologout')"
          :error="errors.autologout"
        />
      </SettingsCard>
    </template>
  </SystemSettingsTab>
</template>
