<script setup lang="ts">
import { onMounted } from 'vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import StaticAction from '@/features/app/components/StaticAction.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useGeneralSettingsStore } from '../stores/general'

// General / Appearance. The core API lacks these settings (legacy system_general.php):
// the os-10sense plugin serves them.

const store = useGeneralSettingsStore()
onMounted(() => void store.appearance.load())
const text = useFieldText('settings.general.appearance')
</script>

<template>
  <TabPage
    :error="store.appearance.loadError"
    :retry="store.appearance.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.appearance"
        id-prefix="general"
        :field-label="text.label"
      >
        <template #default="{ form, options }">
          <SettingsCard :title="$t('settings.general.appearance.sections.web_interface')">
            <SelectField
              id="general-language"
              v-model="form.language"
              :options="options.language"
              :label="text.label('language')"
              :help="text.help('language')"
              name="language"
            />
            <SelectField
              id="general-theme"
              v-model="form.theme"
              :options="options.theme"
              :label="text.label('theme')"
              :help="text.help('theme')"
              name="theme"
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
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
