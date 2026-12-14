<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import { shownFields } from '@/features/app/components/form/shownFields'
import { fieldKey } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/settings/components/SettingsCard.vue'
import SettingsForm from '@/features/settings/components/SettingsForm.vue'
import type { ModelValues } from '@/lib/modelForm'
import ServicePage from '../../components/ServicePage.vue'
import type { FieldGroup } from '../../fieldGroups'
import { settingsGroups, settingsHidden } from '../fields'
import { useMonitServiceStore } from '../stores/service'
import { useMonitSettingsStore } from '../stores/settings'

/**
 * The general settings, a card per header of upstream's form. Apply saves and
 * applies them, with whatever else of Monit was pending, as upstream's Apply.
 */
const { form } = useMonitSettingsStore()
const { apply, control } = useMonitServiceStore()
const { t } = useTranslation()
onMounted(() => void form.load())

const advanced = ref(false)

/** A card shows when it has a field to show. */
const isShown = (group: FieldGroup, values: ModelValues, errors: Record<string, string>) =>
  shownFields(group.fields, {
    values,
    errors,
    advanced: advanced.value,
    hidden: settingsHidden(values),
  }).length > 0

const legend = (id: string) =>
  ({
    general: t('services.monit.settings.sections.general'),
    httpd: t('services.monit.settings.sections.httpd'),
  })[id] ?? ''
const fieldLabel = (field: string) => t(fieldKey('services.monit.settings', field, 'label'))
</script>

<template>
  <ServicePage
    page="monit"
    :control="control"
    :error="form.loadError"
    :retry="form.load"
    :apply="apply"
  >
    <div class="form-width">
      <div class="d-flex justify-content-end">
        <CheckField
          id="monit-settings-advanced"
          v-model="advanced"
          :label="$t('services.common.advanced')"
          switch
        />
      </div>
      <SettingsForm
        skeleton
        :form="form"
        id-prefix="monit-settings"
        :submit-label="$t('common.apply')"
        :field-label="fieldLabel"
      >
        <template #default="{ form: values, options, errors, required, valid }">
          <template
            v-for="group in settingsGroups"
            :key="group.id"
          >
            <SettingsCard
              v-if="isShown(group, values, errors)"
              :title="legend(group.id)"
            >
              <ModelFields
                :fields="group.fields"
                :values="values"
                :options="options"
                :errors="errors"
                :required="required"
                :valid="valid"
                id-prefix="monit-settings"
                text-base="services.monit.settings"
                :advanced="advanced"
                :hidden="settingsHidden(values)"
                @update="(key, value) => (values[key] = value)"
              />
            </SettingsCard>
          </template>
        </template>
      </SettingsForm>
    </div>
  </ServicePage>
</template>

<style scoped>
.form-width {
  max-width: 40rem;
}
</style>
