<script setup lang="ts">
import { onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import { fieldKey } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/settings/components/SettingsCard.vue'
import SettingsForm from '@/features/settings/components/SettingsForm.vue'
import TabbedPage from '../../components/TabbedPage.vue'
import { hostwatchFields } from '../fields'
import { useHostwatchServiceStore } from '../stores/service'
import { useHostwatchSettingsStore } from '../stores/settings'

/** Host discovery's settings. Apply saves and applies them, as upstream's Apply. */
const { form } = useHostwatchSettingsStore()
const { control } = useHostwatchServiceStore()
const { t } = useTranslation()
onMounted(() => void form.load())

const fieldLabel = (field: string) => t(fieldKey('interfaces.hostwatch.settings', field, 'label'))
</script>

<template>
  <TabbedPage
    page="hostwatch"
    :control="control"
    :error="form.loadError"
    :retry="form.load"
  >
    <div class="form-width">
      <SettingsForm
        skeleton
        :form="form"
        id-prefix="hostwatch-settings"
        :submit-label="$t('common.apply')"
        :field-label="fieldLabel"
      >
        <template #default="{ form: values, options, errors, required, valid }">
          <SettingsCard :title="$t('interfaces.hostwatch.settings.sections.general')">
            <ModelFields
              :fields="hostwatchFields"
              :values="values"
              :options="options"
              :errors="errors"
              :required="required"
              :valid="valid"
              id-prefix="hostwatch-settings"
              text-base="interfaces.hostwatch.settings"
              @update="(key, value) => (values[key] = value)"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
    </div>
  </TabbedPage>
</template>

<style scoped>
.form-width {
  max-width: 40rem;
}
</style>
