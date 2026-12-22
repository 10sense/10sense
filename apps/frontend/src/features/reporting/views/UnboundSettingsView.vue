<script setup lang="ts">
import { onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import ResetSection from '../components/ResetSection.vue'
import { useUnboundStatsSettingsStore } from '../stores/unboundSettings'

const store = useUnboundStatsSettingsStore()
const { t } = useTranslation()
onMounted(() => void store.settings.load())
</script>

<template>
  <!-- FIXME - why reportingPage?
    -->
  <TabPage
    :error="store.settings.loadError"
    :retry="store.settings.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        skeleton
        :form="store.settings"
        id-prefix="unbound"
        :field-label="() => t('reporting.unbound.settings.fields.enabled.label')"
      >
        <template #default="{ form }">
          <SettingsCard :title="$t('reporting.unbound.settings.card')">
            <CheckField
              id="unbound-stats"
              v-model="form.stats"
              switch
              :label="$t('reporting.unbound.settings.fields.enabled.label')"
              :help="$t('reporting.unbound.settings.fields.enabled.help')"
              name="stats"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
      <ResetSection
        :disabled="store.settings.loading"
        :action="store.reset"
        :title="$t('reporting.unbound.reset.title')"
        :message="$t('reporting.unbound.reset.message')"
        :confirm-label="$t('reporting.unbound.reset.confirm')"
        @confirm="store.reset.run()"
      >
        {{ $t('reporting.unbound.reset.label') }}
      </ResetSection>
    </v-form-column>
  </TabPage>
</template>
