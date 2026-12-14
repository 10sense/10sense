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
import { settingsGroups } from '../fields'
import { useDnsmasqServiceStore } from '../stores/service'
import { useDnsmasqSettingsStore } from '../stores/settings'

/** The general settings, a card per header of upstream's form. Saving applies. */
const { form } = useDnsmasqSettingsStore()
const { control } = useDnsmasqServiceStore()
const { t } = useTranslation()
onMounted(() => void form.load())

const advanced = ref(false)

/** A card shows when it has a field to show. */
const isShown = (group: FieldGroup, values: ModelValues, errors: Record<string, string>) =>
  shownFields(group.fields, { values, errors, advanced: advanced.value }).length > 0

const legend = (id: string) =>
  ({
    general: t('services.dnsmasq.settings.sections.general'),
    dns: t('services.dnsmasq.settings.sections.dns'),
    dns_query_forwarding: t('services.dnsmasq.settings.sections.dns_query_forwarding'),
    dhcp: t('services.dnsmasq.settings.sections.dhcp'),
    isc_kea_dhcp_legacy: t('services.dnsmasq.settings.sections.isc_kea_dhcp_legacy'),
  })[id] ?? ''
const fieldLabel = (field: string) => t(fieldKey('services.dnsmasq.settings', field, 'label'))
</script>

<template>
  <ServicePage
    page="dnsmasq"
    :control="control"
    :error="form.loadError"
    :retry="form.load"
  >
    <div class="form-width">
      <div class="d-flex justify-content-end">
        <CheckField
          id="dnsmasq-settings-advanced"
          v-model="advanced"
          :label="$t('services.common.advanced')"
          switch
        />
      </div>
      <SettingsForm
        skeleton
        :form="form"
        id-prefix="dnsmasq-settings"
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
                id-prefix="dnsmasq-settings"
                text-base="services.dnsmasq.settings"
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
