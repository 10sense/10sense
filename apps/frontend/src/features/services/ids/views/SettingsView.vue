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
import { useIdsServiceStore } from '../stores/service'
import { useIdsSettingsStore } from '../stores/settings'

/**
 * The general settings, a card per header of upstream's form. Apply saves and
 * applies them, with whatever rule changes were pending, as upstream's Apply.
 */
const { form } = useIdsSettingsStore()
const { apply, control } = useIdsServiceStore()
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
    general: t('services.intrusion_detection.settings.sections.general'),
    detection: t('services.intrusion_detection.settings.sections.detection'),
    logging: t('services.intrusion_detection.settings.sections.logging'),
  })[id] ?? ''
const fieldLabel = (field: string) =>
  t(fieldKey('services.intrusion_detection.settings', field, 'label'))
</script>

<template>
  <ServicePage
    page="ids"
    :control="control"
    :error="form.loadError"
    :retry="form.load"
    :apply="apply"
  >
    <div class="form-width">
      <div class="d-flex justify-content-end">
        <CheckField
          id="ids-settings-advanced"
          v-model="advanced"
          :label="$t('services.common.advanced')"
          switch
        />
      </div>
      <SettingsForm
        skeleton
        :form="form"
        id-prefix="ids-settings"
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
                id-prefix="ids-settings"
                text-base="services.intrusion_detection.settings"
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
