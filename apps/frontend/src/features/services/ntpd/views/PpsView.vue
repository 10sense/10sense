<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import Notice from '@/features/app/components/Notice.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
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
        text-base="services.network_time.pps"
        :submit-label="$t('common.apply')"
        saves-unchanged
      >
        <template #default="{ bind }">
          <Notice variant="secondary">{{ $t('services.network_time.pps.notice') }}</Notice>
          <SectionCard :title="text.section('pps')">
            <SelectField v-bind="bind.select('port')" />
            <TextField
              v-bind="bind.text('fudge1')"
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
            <CheckField
              v-for="key in flags"
              :key="key"
              v-bind="bind.check(key)"
            />
          </SectionCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
