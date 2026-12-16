<script setup lang="ts">
import { useUnboundServiceStore } from '../stores/service'
import { onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import { fieldKey } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import ServicePage from '../../components/ServicePage.vue'
import {
  sectionFields,
  settingsSections,
  type SettingsGroup,
  type SettingsSection,
} from '../fields'
import { useUnboundSettingsStore } from '../stores/settings'

/**
 * Upstream's General and Advanced pages as one form: the advanced cards show
 * in advanced mode. Saving applies (`reconfigure_general`).
 */
const { general: form } = useUnboundSettingsStore()
const { t } = useTranslation()
onMounted(() => void form.load())

const advanced = ref(false)

/** A card all of whose fields are advanced shows in advanced mode, or with an error. */
function isShown(section: SettingsSection, errors: Record<string, string>) {
  return (
    advanced.value ||
    sectionFields(section).some((field) => !field.advanced || errors[field.key] !== undefined)
  )
}

const legend = (id: SettingsSection['id']) =>
  ({
    general: t('services.unbound.settings.sections.general'),
    advanced: t('services.unbound.settings.sections.advanced'),
    serve_expired: t('services.unbound.settings.sections.serve_expired'),
    logging: t('services.unbound.settings.sections.logging'),
    cache: t('services.unbound.settings.sections.cache'),
  })[id]
const subheading = (id: Exclude<SettingsGroup['id'], 'main'>) =>
  ({
    dhcp: t('services.unbound.settings.groups.dhcp'),
    ipv6: t('services.unbound.settings.groups.ipv6'),
  })[id]
const fieldLabel = (field: string) => t(fieldKey('services.unbound.settings', field, 'label'))
const serviceControl = useUnboundServiceStore().control
</script>

<template>
  <ServicePage
    page="unbound"
    :control="serviceControl"
    :error="form.loadError"
    :retry="form.load"
  >
    <div class="form-width">
    
      <SettingsForm
        skeleton
        :form="form"
        id-prefix="unbound-settings"
        :field-label="fieldLabel"
        :submit-label="$t('common.apply')"
      >
      
        <template #default="{ form: values, options, errors, required, valid }">

            <div class="d-flex justify-end">
        <CheckField
          id="unbound-settings-advanced"
          v-model="advanced"
          :label="$t('services.common.advanced')"
          switch
        />
      </div>


          <template
            v-for="section in settingsSections"
            :key="section.id"
          >
            <SettingsCard
              v-if="isShown(section, errors)"
              :title="legend(section.id)"
            >
              <template
                v-for="group in section.groups"
                :key="group.id"
              >
                <h3
                  v-if="group.id !== 'main'"
                  class="text-body-large font-weight-semibold border-t pt-3 mt-2 mb-3"
                >
                  {{ subheading(group.id) }}
                </h3>
                <ModelFields
                  :fields="group.fields"
                  :values="values"
                  :options="options"
                  :errors="errors"
                  :required="required"
                  :valid="valid"
                  id-prefix="unbound-settings"
                  text-base="services.unbound.settings"
                  :advanced="advanced"
                  @update="(key, value) => (values[key] = value)"
                />
              </template>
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
