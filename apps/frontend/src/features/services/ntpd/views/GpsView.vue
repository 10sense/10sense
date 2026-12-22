<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import Notice from '@/features/app/components/Notice.vue'
import SettingsAdvancedSwitch from '@/features/app/components/SettingsAdvancedSwitch.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { gpsPresetFlags, gpsPresets, nmeaChecksum } from '../gps'
import { useNtpdSettingsStore, type GpsForm } from '../stores/settings'

/**
 * A serial GPS as ntpd's reference clock (upstream's services_ntpd_gps.php).
 * Choosing a GPS type fills in its preset, as upstream's page does.
 */
const store = useNtpdSettingsStore()
onMounted(() => void store.gps.load())
const text = useFieldText('services.network_time.gps')
const advanced = shallowRef(false)

const flags = ['flag1', 'flag2', 'flag3', 'flag4', 'subsec'] as const

/** A preset sets these fields; stratum and clock ID go back to their defaults. */
function applyPreset(type: string, form: GpsForm) {
  const preset = gpsPresets[type]
  if (!preset) return
  Object.assign(form, preset, gpsPresetFlags, { stratum: '', refid: '' })
}

const sentence = shallowRef('')
const checksum = computed(() => (sentence.value ? nmeaChecksum(sentence.value) : ''))
</script>

<template>
  <TabPage
    :error="store.gps.loadError"
    :retry="store.gps.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.gps"
        id-prefix="ntpd-gps"
        :field-label="text.label"
        :submit-label="$t('common.apply')"
      >
        <template #default="{ form, options }">
          <Notice variant="secondary">{{ $t('services.network_time.gps.notice') }}</Notice>
          <SettingsAdvancedSwitch
            id="ntpd-gps-advanced"
            v-model="advanced"
          />
          <SettingsCard :title="text.section('gps')">
            <SelectField
              id="ntpd-gps-type"
              v-model="form.type"
              :options="options.type"
              :label="text.label('type')"
              :help="text.help('type')"
              name="type"
              @update:model-value="applyPreset($event, form)"
            />
            <SelectField
              id="ntpd-gps-port"
              v-model="form.port"
              :options="options.port"
              :label="text.label('port')"
              :help="text.help('port')"
              name="port"
            />
            <SelectField
              id="ntpd-gps-speed"
              v-model="form.speed"
              :options="options.speed"
              :label="text.label('speed')"
              :help="text.help('speed')"
              name="speed"
            />
            <MultiSelectField
              id="ntpd-gps-nmea"
              v-model="form.nmea"
              :options="options.nmea"
              :label="text.label('nmea')"
              :help="text.help('nmea')"
              name="nmea"
            />
            <TextField
              v-for="key in ['fudge1', 'fudge2'] as const"
              :id="`ntpd-gps-${key}`"
              :key="key"
              v-model="form[key]"
              :label="text.label(key)"
              :help="text.help(key)"
              inputmode="decimal"
              :name="key"
            />
            <TextField
              id="ntpd-gps-stratum"
              v-model="form.stratum"
              :label="text.label('stratum')"
              :help="text.help('stratum')"
              inputmode="numeric"
              name="stratum"
            />
            <TextField
              id="ntpd-gps-refid"
              v-model="form.refid"
              :label="text.label('refid')"
              :help="text.help('refid')"
              name="refid"
            />
          </SettingsCard>
          <SettingsCard
            :title="text.section('flags')"
            :description="text.section('flags_description')"
          >
            <!-- As upstream's page: exactly one of prefer and noselect is checked. -->
            <CheckField
              id="ntpd-gps-prefer"
              v-model="form.prefer"
              :label="text.label('prefer')"
              name="prefer"
              @update:model-value="form.noselect = !$event"
            />
            <CheckField
              id="ntpd-gps-noselect"
              v-model="form.noselect"
              :label="text.label('noselect')"
              name="noselect"
              @update:model-value="form.prefer = !$event"
            />
            <CheckField
              v-for="key in flags"
              :id="`ntpd-gps-${key}`"
              :key="key"
              v-model="form[key]"
              :label="text.label(key)"
              :name="key"
            />
          </SettingsCard>
          <SettingsCard
            v-if="advanced"
            :title="text.section('initialization')"
          >
            <TextAreaField
              id="ntpd-gps-initcmd"
              v-model="form.initcmd"
              :label="text.label('initcmd')"
              :help="text.help('initcmd')"
              name="initcmd"
              monospace
            />
            <TextField
              id="ntpd-gps-nmeastring"
              v-model="sentence"
              :label="$t('services.network_time.gps.checksum.label')"
              :help="$t('services.network_time.gps.checksum.help')"
            />
            <p
              class="text-body-medium mb-3"
              aria-live="polite"
            >
              {{
                checksum
                  ? $t('services.network_time.gps.checksum.result', { checksum })
                  : $t('services.network_time.gps.checksum.empty')
              }}
            </p>
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
