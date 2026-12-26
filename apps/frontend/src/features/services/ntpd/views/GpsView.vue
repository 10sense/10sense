<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import Notice from '@/features/app/components/Notice.vue'
import { needsAttention } from '@/features/app/components/form/shownFields'
import SectionCard from '@/features/app/components/SectionCard.vue'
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
        text-base="services.network_time.gps"
        :submit-label="$t('common.apply')"
        saves-unchanged
      >
        <template #default="{ form, errors, required, bind }">
          <Notice variant="secondary">{{ $t('services.network_time.gps.notice') }}</Notice>
          <SectionCard :title="text.section('gps')">
            <SelectField
              v-bind="bind.select('type')"
              @update:model-value="applyPreset($event, form)"
            />
            <SelectField v-bind="bind.select('port')" />
            <SelectField v-bind="bind.select('speed')" />
            <MultiSelectField v-bind="bind.multi('nmea')" />
            <TextField
              v-for="key in ['fudge1', 'fudge2'] as const"
              :key="key"
              v-bind="bind.text(key)"
              inputmode="decimal"
            />
            <TextField
              v-bind="bind.text('stratum')"
              inputmode="numeric"
            />
            <TextField v-bind="bind.text('refid')" />
          </SectionCard>
          <SectionCard
            :title="text.section('flags')"
            :description="text.section('flags_description')"
          >
            <!-- As upstream's page: exactly one of prefer and noselect is checked. -->
            <CheckField
              v-bind="bind.check('prefer')"
              @update:model-value="form.noselect = !$event"
            />
            <CheckField
              v-bind="bind.check('noselect')"
              @update:model-value="form.prefer = !$event"
            />
            <CheckField
              v-for="key in flags"
              :key="key"
              v-bind="bind.check(key)"
            />
          </SectionCard>
          <SectionCard
            collapsible
            :attention="needsAttention(['initcmd'], { values: form, errors, required })"
            :title="text.section('initialization')"
          >
            <TextAreaField
              v-bind="bind.text('initcmd')"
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
          </SectionCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
