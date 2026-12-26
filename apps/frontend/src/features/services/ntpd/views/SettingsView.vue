<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { needsAttention } from '@/features/app/components/form/shownFields'
import SectionCard from '@/features/app/components/SectionCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useNtpdSettingsStore } from '../stores/settings'

/**
 * The settings of upstream's services_ntpd.php, without its time servers (their
 * own tab). What upstream hides behind its Advanced buttons is in cards that open.
 */
const store = useNtpdSettingsStore()
onMounted(() => void store.settings.load())
const text = useFieldText('services.network_time.settings')

const general = ['clientmode'] as const
const syslog = ['logpeer', 'logsys'] as const
const statistics = ['clockstats', 'loopstats', 'peerstats'] as const
const restrictions = [
  'kod',
  'limited',
  'nomodify',
  'noquery',
  'noserve',
  'nopeer',
  'notrap',
] as const

/** The leap second file, read in the browser into the text field (upstream uploads it). */
async function readLeapFile(file: File | File[] | null | undefined, form: { leapsec: string }) {
  const chosen = Array.isArray(file) ? file[0] : file
  if (chosen) form.leapsec = await chosen.text()
}
</script>

<template>
  <TabPage
    :error="store.settings.loadError"
    :retry="store.settings.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.settings"
        id-prefix="ntpd-settings"
        text-base="services.network_time.settings"
        :submit-label="$t('common.apply')"
        saves-unchanged
      >
        <template #default="{ form, errors, required, bind }">
          <SectionCard :title="text.section('general')">
            <CheckField
              v-for="key in general"
              :key="key"
              v-bind="bind.check(key)"
            />
            <InterfacesField v-bind="bind.interfaces('interface')" />
            <TextField
              v-bind="bind.text('orphan')"
              inputmode="numeric"
            />
            <TextField
              v-bind="bind.text('maxclock')"
              inputmode="numeric"
            />
            <CheckField v-bind="bind.check('statsgraph')" />
          </SectionCard>
          <SectionCard
            :title="text.section('syslog')"
            :description="text.section('syslog_description')"
          >
            <CheckField
              v-for="key in syslog"
              :key="key"
              v-bind="bind.check(key)"
            />
          </SectionCard>
          <SectionCard
            collapsible
            :attention="needsAttention(statistics, { values: form, errors, required })"
            :title="text.section('statistics')"
            :description="text.section('statistics_description')"
          >
            <CheckField
              v-for="key in statistics"
              :key="key"
              v-bind="bind.check(key)"
            />
          </SectionCard>
          <SectionCard
            collapsible
            :attention="needsAttention(restrictions, { values: form, errors, required })"
            :title="text.section('restrictions')"
            :description="text.section('restrictions_description')"
          >
            <CheckField
              v-for="key in restrictions"
              :key="key"
              v-bind="bind.check(key)"
            />
          </SectionCard>
          <SectionCard
            collapsible
            :attention="needsAttention(['leapsec'], { values: form, errors, required })"
            :title="text.section('leap_seconds')"
            :description="text.section('leap_seconds_description')"
          >
            <TextAreaField
              v-bind="bind.text('leapsec')"
              monospace
            />
            <div class="mb-3">
              <label
                for="ntpd-settings-leapfile"
                class="text-body-medium font-weight-medium d-block mb-1"
                >{{ $t('services.network_time.settings.leap_file') }}</label
              >
              <v-file-input
                id="ntpd-settings-leapfile"
                @update:model-value="readLeapFile($event, form)"
              />
            </div>
          </SectionCard>
          <SectionCard
            v-if="form.custom_options !== undefined"
            collapsible
            :attention="needsAttention(['custom_options'], { values: form, errors, required })"
            :title="text.section('advanced')"
          >
            <TextAreaField
              v-bind="bind.text('custom_options')"
              monospace
            />
          </SectionCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
