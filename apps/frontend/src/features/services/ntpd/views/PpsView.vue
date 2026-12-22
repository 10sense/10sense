<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import Notice from '@/features/app/components/Notice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useNtpdSettingsStore } from '../stores/settings'

/** A Pulse Per Second source as a reference clock (upstream's services_ntpd_pps.php). */
const store = useNtpdSettingsStore()
onMounted(() => void store.pps.load())
const text = useFieldText('services.network_time.pps')

const flags = ['flag2', 'flag3', 'flag4'] as const
</script>

<template>
  <TabPage
    :error="store.pps.loadError"
    :retry="store.pps.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.pps"
        id-prefix="ntpd-pps"
        :field-label="text.label"
        :submit-label="$t('common.apply')"
      >
        <template #default="{ form, options }">
          <Notice variant="secondary">{{ $t('services.network_time.pps.notice') }}</Notice>
          <SettingsCard :title="text.section('pps')">
            <SelectField
              id="ntpd-pps-port"
              v-model="form.port"
              :options="options.port"
              :label="text.label('port')"
              :help="text.help('port')"
              name="port"
            />
            <TextField
              id="ntpd-pps-fudge1"
              v-model="form.fudge1"
              :label="text.label('fudge1')"
              :help="text.help('fudge1')"
              inputmode="decimal"
              name="fudge1"
            />
            <TextField
              id="ntpd-pps-stratum"
              v-model="form.stratum"
              :label="text.label('stratum')"
              :help="text.help('stratum')"
              inputmode="numeric"
              name="stratum"
            />
            <TextField
              id="ntpd-pps-refid"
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
            <CheckField
              v-for="key in flags"
              :id="`ntpd-pps-${key}`"
              :key="key"
              v-model="form[key]"
              :label="text.label(key)"
              :name="key"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
