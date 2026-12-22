<script setup lang="ts">
import { onMounted } from 'vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import StaticAction from '@/features/app/components/StaticAction.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useGeneralSettingsStore } from '../stores/general'

// General / Identity. The core API lacks these settings (legacy system_general.php and system_advanced_admin.php):
// the os-10sense plugin serves them.

const store = useGeneralSettingsStore()
onMounted(() => void store.identity.load())
const text = useFieldText('settings.general.identity')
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
        :field-label="text.label"
      >
        <template #default="{ form, options }">
          <SettingsCard :title="$t('settings.general.identity.sections.system')">
            <TextField
              id="general-hostname"
              v-model="form.hostname"
              :label="text.label('hostname')"
              :help="text.help('hostname')"
              name="hostname"
            />
            <TextField
              id="general-domain"
              v-model="form.domain"
              :label="text.label('domain')"
              :help="text.help('domain')"
              name="domain"
            />
            <SelectField
              id="general-timezone"
              v-model="form.timezone"
              :options="options.timezone"
              :label="text.label('timezone')"
              :help="text.help('timezone')"
              name="timezone"
            />
            <SelectField
              v-if="'deployment' in form"
              id="general-deployment"
              v-model="form.deployment"
              :options="options.deployment"
              :label="text.label('deployment')"
              :help="text.help('deployment')"
              name="deployment"
            />
          </SettingsCard>
          <SettingsCard
            :title="$t('settings.general.identity.sections.wizard')"
            disabled
          >
            <template #actions>
              <StaticAction>{{ $t('settings.general.identity.run_wizard') }}</StaticAction>
            </template>
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
