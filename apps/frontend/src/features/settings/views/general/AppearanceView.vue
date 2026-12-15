<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import StaticAction from '../../components/common/StaticAction.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SystemSettingsTab from '../../components/SystemSettingsTab.vue'
import { useGeneralSettingsStore } from '../../stores/system/general'

// General / Appearance. The core API lacks these settings (legacy system_general.php):
// the os-10sense plugin serves them.

const store = useGeneralSettingsStore()
const text = useFieldText('settings.general.appearance')
</script>

<template>
  <SystemSettingsTab
    page="general"
    :tab="store.appearance"
    id-prefix="general"
    :field-label="text.label"
  >
    <template #default="{ form, options, errors }">
      <SettingsCard :title="$t('settings.general.appearance.sections.web_interface')">
        <SelectField
          id="general-language"
          v-model="form.language"
          :options="options.language"
          :label="text.label('language')"
          :help="text.help('language')"
          :error="errors.language"
        />
        <SelectField
          id="general-theme"
          v-model="form.theme"
          :options="options.theme"
          :label="text.label('theme')"
          :help="text.help('theme')"
          :error="errors.theme"
        />
      </SettingsCard>
      <SettingsCard
        :title="$t('settings.general.appearance.sections.picture')"
        disabled
        :description="$t('settings.general.appearance.descriptions.picture')"
      >
        <template #actions>
          <StaticAction>{{ $t('settings.general.appearance.upload_picture') }}</StaticAction>
        </template>
      </SettingsCard>
    </template>
  </SystemSettingsTab>
</template>
