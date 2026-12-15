<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import StaticAction from '../../components/common/StaticAction.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SystemSettingsTab from '../../components/SystemSettingsTab.vue'
import { useGeneralSettingsStore } from '../../stores/system/general'

// General / Identity. The core API lacks these settings (legacy system_general.php and system_advanced_admin.php):
// the os-10sense plugin serves them.

const store = useGeneralSettingsStore()
const text = useFieldText('settings.general.identity')
</script>

<template>
  <SystemSettingsTab
    page="general"
    :tab="store.identity"
    id-prefix="general"
    :field-label="text.label"
  >
    <template #default="{ form, options, errors }">
      <SettingsCard :title="$t('settings.general.identity.sections.system')">
        <TextField
          id="general-hostname"
          v-model="form.hostname"
          :label="text.label('hostname')"
          :help="text.help('hostname')"
          :error="errors.hostname"
        />
        <TextField
          id="general-domain"
          v-model="form.domain"
          :label="text.label('domain')"
          :help="text.help('domain')"
          :error="errors.domain"
        />
        <SelectField
          id="general-timezone"
          v-model="form.timezone"
          :options="options.timezone"
          :label="text.label('timezone')"
          :help="text.help('timezone')"
          :error="errors.timezone"
        />
        <SelectField
          v-if="'deployment' in form"
          id="general-deployment"
          v-model="form.deployment"
          :options="options.deployment"
          :label="text.label('deployment')"
          :help="text.help('deployment')"
          :error="errors.deployment"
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
  </SystemSettingsTab>
</template>
