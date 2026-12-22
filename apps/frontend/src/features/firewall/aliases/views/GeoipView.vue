<script setup lang="ts">
import { onMounted } from 'vue'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { formatNumber } from '@/lib/format'
import { useGeoipStore } from '../stores/geoip'

/**
 * Where GeoIP aliases get their address ranges (geoIPSettings.xml), and what
 * was downloaded from there. A save waits for the aliases' apply.
 */
const { form } = useGeoipStore()
const text = useFieldText('firewall.aliases.geoip')
onMounted(() => void form.load())
</script>

<template>
  <TabPage
    :error="form.loadError"
    :retry="form.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        skeleton
        :form="form"
        id-prefix="firewall-geoip"
        :field-label="text.label"
      >
        <template #default="{ form: values, options }">
          <SettingsCard :title="$t('firewall.aliases.geoip.title')">
            <template #info>
              <div class="mb-4">
                <FactList>
                  <FactItem
                    :label="text.label('timestamp')"
                    :empty="!options.timestamp"
                    >{{ options.timestamp }}</FactItem
                  >
                  <FactItem :label="text.label('address_count')">{{
                    formatNumber(options.addressCount)
                  }}</FactItem>
                </FactList>
              </div>
            </template>
            <TextField
              id="firewall-geoip-url"
              v-model="values.url"
              name="url"
              :label="text.label('url')"
              :help="text.help('url')"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
