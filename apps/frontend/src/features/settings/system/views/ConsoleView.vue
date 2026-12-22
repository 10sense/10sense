<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useManagementSettingsStore } from '../stores/management'

// Management access / Console. The core API lacks these settings (legacy system_advanced_admin.php):
// the os-10sense plugin serves them.

const store = useManagementSettingsStore()
onMounted(() => void store.console.load())
const text = useFieldText('settings.management.console')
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
        :field-label="text.label"
      >
        <template #default="{ form, options }">
          <SettingsCard :title="$t('settings.management.console.sections.console')">
            <SelectField
              id="management-primaryconsole"
              v-model="form.primaryconsole"
              :options="options.primaryconsole"
              :label="text.label('primaryconsole')"
              :help="text.help('primaryconsole')"
              name="primaryconsole"
            />
            <SelectField
              id="management-secondaryconsole"
              v-model="form.secondaryconsole"
              :options="options.secondaryconsole"
              :label="text.label('secondaryconsole')"
              :help="text.help('secondaryconsole')"
              name="secondaryconsole"
            />
            <SelectField
              id="management-serialspeed"
              v-model="form.serialspeed"
              :options="options.serialspeed"
              :label="text.label('serialspeed')"
              :help="text.help('serialspeed')"
              name="serialspeed"
            />
            <CheckField
              id="management-serialusb"
              v-model="form.serialusb"
              :label="text.label('serialusb')"
              :help="text.help('serialusb')"
              name="serialusb"
            />
            <CheckField
              id="management-console_menu_password"
              v-model="form.console_menu_password"
              :label="text.label('console_menu_password')"
              name="console_menu_password"
            />
          </SettingsCard>
          <SettingsCard :title="$t('settings.management.console.sections.shell')">
            <TextField
              id="management-autologout"
              v-model="form.autologout"
              :label="text.label('autologout')"
              :help="text.help('autologout')"
              name="autologout"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
