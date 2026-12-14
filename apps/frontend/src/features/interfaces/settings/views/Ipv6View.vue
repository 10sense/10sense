<script setup lang="ts">
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useTranslation } from 'i18next-vue'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import { fieldKey } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/settings/components/SettingsCard.vue'
import SettingsForm from '@/features/settings/components/SettingsForm.vue'
import TabbedPage from '../../components/TabbedPage.vue'
import DuidField from '../components/DuidField.vue'
import { ipv6Fields } from '../fields'
import { useInterfaceSettingsStore } from '../stores/settings'

/** The IPv6 tab: the system's DHCPv6 client. Apply saves and applies, as upstream's Apply. */
const store = useInterfaceSettingsStore()
const { ipv6: form } = store
const { duids } = storeToRefs(store)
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
          <SettingsCard :title="$t('interfaces.settings.sections.ipv6')">
            <ModelFields
              :fields="ipv6Fields"
              :values="values"
              :options="options"
              :errors="errors"
              :required="required"
              :valid="valid"
              id-prefix="interface-settings"
              text-base="interfaces.settings"
              @update="(key, value) => (values[key] = value)"
            >
              <template #custom="custom">
                <DuidField
                  v-bind="custom"
                  :duids="duids"
                />
              </template>
            </ModelFields>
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

/* A number of seconds: five characters wide, plus the input's padding and border. */
.form-width :deep(#interface-settings-dhcp6_ratimeout) {
  width: calc(5ch + 2 * var(--bs-border-width) + 1.5rem);
}
</style>
