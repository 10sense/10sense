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
        text-base="firewall.aliases.geoip"
      >
        <template #default="{ options, bind }">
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
            <TextField v-bind="bind.text('url')" />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
