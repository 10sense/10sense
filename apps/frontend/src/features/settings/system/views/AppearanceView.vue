<script setup lang="ts">
import { onMounted } from 'vue'
import { mdiGithub, mdiWeatherNight, mdiWeatherSunny } from '@mdi/js'
import FieldFrame from '@/features/app/components/form/FieldFrame.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useShellStore } from '@/features/app/stores/shellStore'
import { appVersion } from '@/lib/version'
import { editPath, settingsPaths } from '../../paths'
import { useGeneralSettingsStore } from '../stores/general'
import TintField from './TintField.vue'

// General / Appearance. The core API lacks the language (legacy system_general.php):
// the os-10sense plugin serves it. The theme and the tint are this browser's own;
// the theme of the legacy GUI is not offered, as it changes nothing here.

const REPOSITORY = 'https://github.com/10sense/10sense'
const pluginDetails = editPath(settingsPaths.updatesPlugins, 'os-10sense')

const store = useGeneralSettingsStore()
onMounted(() => void store.appearance.load())
const shell = useShellStore()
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
            <FieldFrame
              id="general-theme"
              :label="text.label('theme')"
              :help="text.help('theme')"
            >
              <v-btn-toggle
                id="general-theme"
                v-model="shell.dark"
                mandatory
                divided
                variant="outlined"
                density="compact"
                role="group"
                aria-labelledby="general-theme-label"
                aria-describedby="general-theme-help"
              >
                <v-btn
                  :value="false"
                  :aria-pressed="!shell.dark"
                  :prepend-icon="mdiWeatherSunny"
                  :text="$t('settings.general.appearance.light')"
                />
                <!-- In the dark theme's own colours, also while the light one is in use. -->
                <v-btn
                  :value="true"
                  theme="dark"
                  variant="flat"
                  color="surface"
                  :aria-pressed="shell.dark"
                  :prepend-icon="mdiWeatherNight"
                  :text="$t('settings.general.appearance.dark')"
                />
              </v-btn-toggle>
            </FieldFrame>
            <TintField
              id="general-tint"
              v-model="shell.tint"
              :label="text.label('tint')"
              :help="text.help('tint')"
            />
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
