<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import { shownFields } from '@/features/app/components/form/shownFields'
import { fieldKey } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/settings/components/SettingsCard.vue'
import SettingsForm from '@/features/settings/components/SettingsForm.vue'
import type { ModelValues } from '@/lib/modelForm'
import ServicePage from '../../../components/ServicePage.vue'
import type { FieldGroup } from '../../../fieldGroups'
import { useKeaServiceStore } from '../../stores/service'
import { settingsGroups } from '../fields'
import { useKeaDhcpv6SettingsStore } from '../stores/settings'

/**
 * The DHCPv6 settings, a card per header of upstream's form. With "Manual
 * config" on, only the Service card shows, as upstream hides the rest. Saving
 * applies.
 */
const { form } = useKeaDhcpv6SettingsStore()
const { control } = useKeaServiceStore()
const { t } = useTranslation()
onMounted(() => void form.load())

const advanced = ref(false)
// As upstream: in manual config the switch that turns it off is advanced, so show it.
watch(
  () => form.saved?.['general.manual_config'],
  (manual) => {
    if (manual === true) advanced.value = true
  },
  { immediate: true }
)

/** A card shows when it has a field to show; with manual config, the Service card only. */
function isShown(group: FieldGroup, values: ModelValues, errors: Record<string, string>) {
  if (values['general.manual_config'] === true && group.id !== 'service') return false
  return shownFields(group.fields, { values, errors, advanced: advanced.value }).length > 0
}

const legend = (id: string) =>
  ({
    service: t('services.kea.dhcpv6.settings.sections.service'),
    general: t('services.kea.dhcpv6.settings.sections.general'),
    lease_expiration: t('services.kea.dhcpv6.settings.sections.lease_expiration'),
    high_availability: t('services.kea.dhcpv6.settings.sections.high_availability'),
  })[id] ?? ''
const fieldLabel = (field: string) => t(fieldKey('services.kea.dhcpv6.settings', field, 'label'))
</script>

<template>
  <ServicePage
    page="keaDhcpv6"
    :control="control"
    :error="form.loadError"
    :retry="form.load"
  >
    <div class="form-width">
      <div class="d-flex justify-content-end">
        <CheckField
          id="kea6-settings-advanced"
          v-model="advanced"
          :label="$t('services.common.advanced')"
          switch
        />
      </div>
      <SettingsForm
        skeleton
        :form="form"
        id-prefix="kea6-settings"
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
                id-prefix="kea6-settings"
                text-base="services.kea.dhcpv6.settings"
                :advanced="advanced"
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
