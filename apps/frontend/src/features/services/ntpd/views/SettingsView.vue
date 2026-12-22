<script setup lang="ts">
import { onMounted, shallowRef } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/form/AdvancedSwitch.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useNtpdSettingsStore } from '../stores/settings'

/**
 * The settings of upstream's services_ntpd.php, without its time servers (their
 * own tab). Advanced shows what upstream hides behind its Advanced buttons.
 */
const store = useNtpdSettingsStore()
onMounted(() => void store.settings.load())
const text = useFieldText('services.network_time.settings')
const advanced = shallowRef(false)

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
        :field-label="text.label"
        :submit-label="$t('common.apply')"
      >
        <template #default="{ form, options }">
          <AdvancedSwitch
            id="ntpd-settings-advanced"
            v-model="advanced"
            pinned
          />
          <SettingsCard :title="text.section('general')">
            <CheckField
              v-for="key in general"
              :id="`ntpd-settings-${key}`"
              :key="key"
              v-model="form[key]"
              :label="text.label(key)"
              :help="text.help(key)"
              :name="key"
            />
            <InterfacesField
              id="ntpd-settings-interface"
              v-model="form.interface"
              :options="options.interface"
              :label="text.label('interface')"
              :help="text.help('interface')"
              :placeholder="text.placeholder('interface')"
              name="interface"
            />
            <TextField
              id="ntpd-settings-orphan"
              v-model="form.orphan"
              :label="text.label('orphan')"
              :help="text.help('orphan')"
              :placeholder="text.placeholder('orphan')"
              inputmode="numeric"
              name="orphan"
            />
            <TextField
              id="ntpd-settings-maxclock"
              v-model="form.maxclock"
              :label="text.label('maxclock')"
              :help="text.help('maxclock')"
              :placeholder="text.placeholder('maxclock')"
              inputmode="numeric"
              name="maxclock"
            />
            <CheckField
              id="ntpd-settings-statsgraph"
              v-model="form.statsgraph"
              :label="text.label('statsgraph')"
              :help="text.help('statsgraph')"
              name="statsgraph"
            />
          </SettingsCard>
          <SettingsCard
            :title="text.section('syslog')"
            :description="text.section('syslog_description')"
          >
            <CheckField
              v-for="key in syslog"
              :id="`ntpd-settings-${key}`"
              :key="key"
              v-model="form[key]"
              :label="text.label(key)"
              :name="key"
            />
          </SettingsCard>
          <template v-if="advanced">
            <SettingsCard
              :title="text.section('statistics')"
              :description="text.section('statistics_description')"
            >
              <CheckField
                v-for="key in statistics"
                :id="`ntpd-settings-${key}`"
                :key="key"
                v-model="form[key]"
                :label="text.label(key)"
                :name="key"
              />
            </SettingsCard>
            <SettingsCard
              :title="text.section('restrictions')"
              :description="text.section('restrictions_description')"
            >
              <CheckField
                v-for="key in restrictions"
                :id="`ntpd-settings-${key}`"
                :key="key"
                v-model="form[key]"
                :label="text.label(key)"
                :name="key"
              />
            </SettingsCard>
            <SettingsCard
              :title="text.section('leap_seconds')"
              :description="text.section('leap_seconds_description')"
            >
              <TextAreaField
                id="ntpd-settings-leapsec"
                v-model="form.leapsec"
                :label="text.label('leapsec')"
                :help="text.help('leapsec')"
                name="leapsec"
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
            </SettingsCard>
            <SettingsCard
              v-if="form.custom_options !== undefined"
              :title="text.section('advanced')"
            >
              <TextAreaField
                id="ntpd-settings-custom_options"
                v-model="form.custom_options"
                :label="text.label('custom_options')"
                :help="text.help('custom_options')"
                name="custom_options"
                monospace
              />
            </SettingsCard>
          </template>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
