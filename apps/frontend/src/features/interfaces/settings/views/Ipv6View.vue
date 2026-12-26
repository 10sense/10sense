<script setup lang="ts">
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormFields from '@/features/app/components/form/FormFields.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import type { SettingsModel } from '@/features/app/components/form/settingsLayout'
import TabPage from '@/features/app/components/TabPage.vue'
import DuidField from '../components/DuidField.vue'
import { ipv6Fields } from '../fields'
import { useInterfaceSettingsStore } from '../stores/settings'

/** The IPv6 tab: the system's DHCPv6 client. Apply saves and applies, as upstream's Apply. */
const store = useInterfaceSettingsStore()
const { ipv6: form } = store
const { duids } = storeToRefs(store)
onMounted(() => void form.load())

const model: SettingsModel = { fields: ipv6Fields, textBase: 'interfaces.settings' }
</script>

<template>
  <TabPage
    :error="form.loadError"
    :retry="form.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="form"
        id-prefix="interface-settings"
        :submit-label="$t('common.apply')"
        saves-unchanged
        :model="model"
      >
        <SectionCard :title="$t('interfaces.settings.sections.ipv6')">
          <FormFields>
            <template #custom="custom">
              <DuidField
                v-bind="custom"
                :duids="duids"
              />
            </template>
          </FormFields>
        </SectionCard>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
