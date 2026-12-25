<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useTrustSettingsStore } from '../stores/trustSettings'

const store = useTrustSettingsStore()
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
        text-base="settings.certificates.trust_store"
      >
        <template #default="{ bind }">
          <SectionCard :title="$t('settings.certificates.trust_store.sections.trust')">
            <CheckField v-bind="bind.check('store_intermediate_certs')" />
            <CheckField v-bind="bind.check('fetch_crls')" />
          </SectionCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
