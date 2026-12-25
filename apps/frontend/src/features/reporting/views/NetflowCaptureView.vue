<script setup lang="ts">
import { onMounted } from 'vue'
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
        text-base="reporting.netflow.capture"
      >
        <template #default="{ form, options, errors, required, bind }">
          <SettingsCard :title="$t('reporting.netflow.capture.card')">
            <TagSelectField v-bind="bind.tags('interfaces')" />
            <TagSelectField v-bind="bind.tags('egress_only')" />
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
            <CheckField v-bind="bind.check('enable')" />
            <TagSelectField v-bind="bind.tags('targets')" />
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
                v-bind="bind.text('activeTimeout')"
                inputmode="numeric"
              />
              <TextField
                v-bind="bind.text('inactiveTimeout')"
                inputmode="numeric"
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
