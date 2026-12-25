<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import ResetSection from '../components/ResetSection.vue'
import { useHealthReportsStore } from '../stores/healthReports'
import { useHealthSettingsStore } from '../stores/healthSettings'

const store = useHealthSettingsStore()
const reports = useHealthReportsStore()
onMounted(() => void store.settings.load())
</script>

<template>
  <TabPage
    :error="store.settings.loadError"
    :retry="store.settings.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        skeleton
        :form="store.settings"
        id-prefix="health"
        text-base="reporting.health.settings"
      >
        <template #default="{ bind }">
          <SectionCard :title="$t('reporting.health.settings.card')">
            <CheckField
              v-bind="bind.check('enabled')"
              switch
            />
          </SectionCard>
        </template>
      </SettingsForm>
      <ResetSection
        :disabled="store.settings.loading"
        :action="reports.reset"
        :title="$t('reporting.health.reset.title')"
        :message="$t('reporting.health.reset.message')"
        :confirm-label="$t('reporting.health.reset.confirm')"
        @confirm="reports.reset.run()"
      >
        {{ $t('reporting.health.reset.label') }}
      </ResetSection>
    </v-form-column>
  </TabPage>
</template>
