<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import EmptyListCard from '@/features/app/components/EmptyListCard.vue'
import { usePolling } from '@/features/reporting/composables/usePolling'
import ServicePage from '../../components/ServicePage.vue'
import { useNtpdStatusStore } from '../stores/status'

/** Where the GPS clock is and how many satellites it sees (upstream's GPS Information). */
const store = useNtpdStatusStore()
const { gps } = store
const { t } = useTranslation()
onMounted(() => void gps.load())
usePolling(() => gps.load(), 30_000)

const info = computed(() => gps.data?.info ?? null)
const facts = computed<[string, string][]>(() => {
  const fix = info.value
  if (!fix) return []
  const rows: [string, string][] = []
  if (fix.latitude) {
    rows.push([
      t('services.network_time.gps_status.latitude'),
      `${fix.latitude.decimal} (${fix.latitude.position})`,
    ])
  }
  if (fix.longitude) {
    rows.push([
      t('services.network_time.gps_status.longitude'),
      `${fix.longitude.decimal} (${fix.longitude.position})`,
    ])
  }
  if (fix.altitude) rows.push([t('services.network_time.gps_status.altitude'), fix.altitude])
  if (fix.satellites) {
    const { inView, inUse } = fix.satellites
    const parts = [
      inView && t('services.network_time.gps_status.satellites_in_view', { count: inView }),
      inUse && t('services.network_time.gps_status.satellites_in_use', { count: inUse }),
    ]
    rows.push([t('services.network_time.gps_status.satellites'), parts.filter(Boolean).join(', ')])
  }
  return rows
})

// Every group starts open: the fix is to be read, folding is the user's own choice.
const folded = ref<string[]>([])
const opened = computed({
  get: () => facts.value.map(([label]) => label).filter((label) => !folded.value.includes(label)),
  set: (open) => {
    folded.value = facts.value.map(([label]) => label).filter((label) => !open.includes(label))
  },
})
</script>

<template>
  <ServicePage
    page="networkTime"
    :error="gps.error"
    :retry="gps.load"
  >
    <v-row>
      <v-col
        cols="12"
        md="6"
      >
        <v-card
          v-if="info"
          variant="flat"
          elevation="1"
          class="border-success border-opacity-100"
        >
          <v-card-title
            tag="h2"
            class="text-title-medium"
            >{{ $t('services.network_time.gps_status.title') }}</v-card-title
          >
          <v-divider />
          <v-list
            v-model:opened="opened"
            bg-color="transparent"
            indent="0"
            :lines="false"
          >
            <v-list-group
              v-for="[label, value] in facts"
              :key="label"
              :value="label"
            >
              <template #activator="{ props: activator }">
                <v-list-item
                  v-bind="activator"
                  class="text-medium-emphasis text-label-medium"
                  :title="label"
                />
              </template>
              <v-list-item class="text-high-emphasis">{{ value }}</v-list-item>
            </v-list-group>
            <v-list-item
              v-if="facts.length === 0"
              class="text-disabled"
              :subtitle="$t('services.network_time.gps_status.no_fields')"
            />
          </v-list>
          <template v-if="info.map">
            <v-divider />
            <v-card-actions>
              <v-spacer />
              <v-btn
                :href="info.map"
                target="_blank"
                variant="flat"
                rel="noopener noreferrer"
                :text="$t('services.network_time.gps_status.map')"
              />
            </v-card-actions>
          </template>
        </v-card>
        <EmptyListCard v-else-if="gps.data">
          {{ $t('services.network_time.gps_status.no_gps') }}
        </EmptyListCard>
      </v-col>
    </v-row>
  </ServicePage>
</template>
