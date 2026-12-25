<script setup lang="ts">
import { onMounted } from 'vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useGeneralSettingsStore } from '../stores/general'

// General / Identity. The core API lacks these settings (legacy system_general.php and system_advanced_admin.php):
// the os-10sense plugin serves them.

const store = useGeneralSettingsStore()
onMounted(() => void store.identity.load())
</script>

<template>
  <TabPage
    :error="store.identity.loadError"
    :retry="store.identity.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.identity"
        id-prefix="general"
        text-base="settings.general.identity"
      >
        <template #default="{ form, bind }">
          <SettingsCard :title="$t('settings.general.identity.sections.system')">
            <TextField v-bind="bind.text('hostname')" />
            <TextField v-bind="bind.text('domain')" />
            <SelectField v-bind="bind.select('timezone')" />
            <SelectField
              v-if="'deployment' in form"
              v-bind="bind.select('deployment')"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
