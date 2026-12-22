<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useTrustSettingsStore } from '../stores/trustSettings'

const store = useTrustSettingsStore()
const text = useFieldText('settings.certificates.trust_store')
onMounted(() => void store.settings.load())
</script>

<template>
  <TabPage
    :error="store.settings.loadError"
    :retry="store.settings.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.settings"
        id-prefix="trust"
        :field-label="text.label"
      >
        <template #default="{ form }">
          <SettingsCard :title="$t('settings.certificates.trust_store.sections.trust')">
            <CheckField
              id="trust-store_intermediate_certs"
              v-model="form.store_intermediate_certs"
              :label="text.label('store_intermediate_certs')"
              :help="text.help('store_intermediate_certs')"
              name="store_intermediate_certs"
            />
            <CheckField
              id="trust-fetch_crls"
              v-model="form.fetch_crls"
              :label="text.label('fetch_crls')"
              :help="text.help('fetch_crls')"
              name="fetch_crls"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
