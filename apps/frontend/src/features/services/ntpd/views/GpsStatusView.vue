<script setup lang="ts">
import { computed, onMounted } from 'vue'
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
</script>

<template>
  <ServicePage
    page="networkTime"
    :error="gps.error"
    :retry="gps.load"
  >
    <v-card v-if="info">
      <v-card-item>
        <v-card-title tag="h2">{{ $t('services.network_time.gps_status.title') }}</v-card-title>
      </v-card-item>
      <v-divider />
      <v-list
        bg-color="transparent"
        :lines="false"
      >
        <v-list-item
          v-for="[label, value] in facts"
          :key="label"
          :title="label"
        >
          <template #append>
            <span class="text-body-medium">{{ value }}</span>
          </template>
        </v-list-item>
        <v-list-item
          v-if="facts.length === 0"
          :title="$t('services.network_time.gps_status.no_fields')"
        />
      </v-list>
      <template v-if="info.map">
        <v-divider />
        <v-card-actions>
          <v-btn
            :href="info.map"
            target="_blank"
            rel="noopener noreferrer"
            :text="$t('services.network_time.gps_status.map')"
          />
        </v-card-actions>
      </template>
    </v-card>
    <EmptyListCard v-else-if="gps.data">
      {{ $t('services.network_time.gps_status.no_gps') }}
    </EmptyListCard>
  </ServicePage>
</template>
