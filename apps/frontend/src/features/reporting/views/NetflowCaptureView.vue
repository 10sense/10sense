<script setup lang="ts">
import { onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import FieldFrame from '@/features/app/components/form/FieldFrame.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import { needsAttention } from '@/features/app/components/form/shownFields'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import ResetSection from '../components/ResetSection.vue'
import { useNetflowSettingsStore } from '../stores/netflowSettings'

const store = useNetflowSettingsStore()
const { t } = useTranslation()

const labels: Record<string, () => string> = {
  interfaces: () => t('reporting.netflow.capture.fields.interfaces.label'),
  egress_only: () => t('reporting.netflow.capture.fields.egress_only.label'),
  version: () => t('reporting.netflow.capture.fields.version.label'),
  enable: () => t('reporting.netflow.capture.fields.enable.label'),
  targets: () => t('reporting.netflow.capture.fields.targets.label'),
  activeTimeout: () => t('reporting.netflow.capture.fields.active_timeout.label'),
  inactiveTimeout: () => t('reporting.netflow.capture.fields.inactive_timeout.label'),
}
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
        id-prefix="netflow"
        :field-label="(field) => labels[field]?.() ?? field"
      >
        <template #default="{ form, options, errors, required }">
          <SettingsCard :title="$t('reporting.netflow.capture.card')">
            <TagSelectField
              id="netflow-interfaces"
              v-model="form.interfaces"
              :label="$t('reporting.netflow.capture.fields.interfaces.label')"
              :help="$t('reporting.netflow.capture.fields.interfaces.help')"
              :options="options.interfaces"
              name="interfaces"
            />
            <TagSelectField
              id="netflow-egress_only"
              v-model="form.egress_only"
              :label="$t('reporting.netflow.capture.fields.egress_only.label')"
              :help="$t('reporting.netflow.capture.fields.egress_only.help')"
              :options="options.egress_only"
              name="egress_only"
            />
            <FieldFrame
              id="netflow-version"
              v-slot="{ describedBy }"
              :label="$t('reporting.netflow.capture.fields.version.label')"
              :help="$t('reporting.netflow.capture.fields.version.help')"
              name="version"
            >
              <OptionSelect
                id="netflow-version"
                v-model="form.version"
                :options="options.version"
                :aria-describedby="describedBy"
              />
            </FieldFrame>
            <CheckField
              id="netflow-enable"
              v-model="form.enable"
              :label="$t('reporting.netflow.capture.fields.enable.label')"
              :help="$t('reporting.netflow.capture.fields.enable.help')"
              name="enable"
            />
            <TagSelectField
              id="netflow-targets"
              v-model="form.targets"
              :label="$t('reporting.netflow.capture.fields.targets.label')"
              :help="$t('reporting.netflow.capture.fields.targets.help')"
              name="targets"
            />
            <AdvancedFields
              :attention="
                needsAttention(['activeTimeout', 'inactiveTimeout'], {
                  values: form,
                  errors,
                  required,
                })
              "
            >
              <TextField
                id="netflow-activeTimeout"
                v-model="form.activeTimeout"
                inputmode="numeric"
                :label="$t('reporting.netflow.capture.fields.active_timeout.label')"
                :help="$t('reporting.netflow.capture.fields.active_timeout.help')"
                name="activeTimeout"
              />
              <TextField
                id="netflow-inactiveTimeout"
                v-model="form.inactiveTimeout"
                inputmode="numeric"
                :label="$t('reporting.netflow.capture.fields.inactive_timeout.label')"
                :help="$t('reporting.netflow.capture.fields.inactive_timeout.help')"
                name="inactiveTimeout"
              />
            </AdvancedFields>
          </SettingsCard>
        </template>
      </SettingsForm>
      <ResetSection
        :disabled="store.settings.loading"
        :action="store.reset"
        :title="$t('reporting.netflow.reset.title')"
        :message="$t('reporting.netflow.reset.message')"
        :confirm-label="$t('reporting.netflow.reset.confirm')"
        @confirm="store.reset.run()"
      >
        {{ $t('reporting.netflow.reset.label') }}
      </ResetSection>
    </v-form-column>
  </TabPage>
</template>
