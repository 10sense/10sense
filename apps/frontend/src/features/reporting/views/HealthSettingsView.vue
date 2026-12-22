<script setup lang="ts">
import { onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import ResetSection from '../components/ResetSection.vue'
import { useHealthReportsStore } from '../stores/healthReports'
import { useHealthSettingsStore } from '../stores/healthSettings'

const store = useHealthSettingsStore()
const reports = useHealthReportsStore()
const { t } = useTranslation()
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
        :field-label="() => t('reporting.health.settings.fields.enabled.label')"
      >
        <template #default="{ form }">
          <SettingsCard :title="$t('reporting.health.settings.card')">
            <CheckField
              id="health-enabled"
              v-model="form.enabled"
              switch
              :label="$t('reporting.health.settings.fields.enabled.label')"
              :help="$t('reporting.health.settings.fields.enabled.help')"
              name="enabled"
            />
          </SettingsCard>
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
