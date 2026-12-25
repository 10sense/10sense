<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useManagementSettingsStore } from '../stores/management'

// Management access / Console. The core API lacks these settings (legacy system_advanced_admin.php):
// the os-10sense plugin serves them.

const store = useManagementSettingsStore()
onMounted(() => void store.console.load())
</script>

<template>
  <TabPage
    :error="store.console.loadError"
    :retry="store.console.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.console"
        id-prefix="management"
        text-base="settings.management.console"
      >
        <template #default="{ bind }">
          <SettingsCard :title="$t('settings.management.console.sections.console')">
            <SelectField v-bind="bind.select('primaryconsole')" />
            <SelectField v-bind="bind.select('secondaryconsole')" />
            <SelectField v-bind="bind.select('serialspeed')" />
            <CheckField v-bind="bind.check('serialusb')" />
            <CheckField v-bind="bind.check('console_menu_password')" />
          </SettingsCard>
          <SettingsCard :title="$t('settings.management.console.sections.shell')">
            <TextField v-bind="bind.text('autologout')" />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
