<script setup lang="ts">
import { onMounted } from 'vue'
import { mdiGithub } from '@mdi/js'
import SelectField from '@/features/app/components/form/SelectField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import ThemeSelector from '@/features/app/components/ThemeSelector.vue'
import { appVersion } from '@/lib/version'
import { editPath, settingsPaths } from '../../paths'
import { useGeneralSettingsStore } from '../stores/general'

// General / Appearance. The core API lacks the language (legacy system_general.php):
// the os-10sense plugin serves it. The theme and the tint are this browser's own;
// the theme of the legacy GUI is not offered, as it changes nothing here.

const REPOSITORY = 'https://github.com/10sense/10sense'
const pluginDetails = editPath(settingsPaths.updatesPlugins, 'os-10sense')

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
            <ThemeSelector id-prefix="general" />
            <p class="mb-3">
              {{ $t('settings.general.appearance.version', { version: appVersion }) }}
            </p>
            <template #actions>
              <v-btn
                variant="flat"
                class="align-self-center"
                :to="pluginDetails"
              >
                {{ $t('settings.general.appearance.plugin_details') }}
              </v-btn>
              <v-btn
                variant="text"
                size="large"
                :icon="mdiGithub"
                :href="REPOSITORY"
                target="_blank"
                rel="noopener noreferrer"
                :aria-label="$t('settings.general.appearance.github')"
              />
            </template>
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
