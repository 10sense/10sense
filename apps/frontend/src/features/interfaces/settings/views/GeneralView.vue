<script setup lang="ts">
import { onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import { fieldKey } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/settings/components/SettingsCard.vue'
import SettingsForm from '@/features/settings/components/SettingsForm.vue'
import TabbedPage from '../../components/TabbedPage.vue'
import { generalFields } from '../fields'
import { useInterfaceSettingsStore } from '../stores/settings'

/** The General tab: hardware offloading. Apply saves and applies, as upstream's Apply. */
const { general: form } = useInterfaceSettingsStore()
const { t } = useTranslation()
onMounted(() => void form.load())

const fieldLabel = (field: string) => t(fieldKey('interfaces.settings', field, 'label'))
</script>

<template>
  <TabbedPage
    page="settings"
    :error="form.loadError"
    :retry="form.load"
  >
    <div class="form-width">
      <SettingsForm
        skeleton
        :form="form"
        id-prefix="interface-settings"
        :submit-label="$t('common.apply')"
        :field-label="fieldLabel"
      >
        <template #default="{ form: values, options, errors, required, valid }">
          <SettingsCard :title="$t('interfaces.settings.sections.general')">
            <ModelFields
              :fields="generalFields"
              :values="values"
              :options="options"
              :errors="errors"
              :required="required"
              :valid="valid"
              id-prefix="interface-settings"
              text-base="interfaces.settings"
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
