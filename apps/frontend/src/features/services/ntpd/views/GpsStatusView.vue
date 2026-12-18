<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailList from '@/features/app/components/DetailList.vue'
import DetailSection from '@/features/app/components/DetailSection.vue'
import Notice from '@/features/app/components/Notice.vue'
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
    <DetailSection
      v-if="info"
      :legend="$t('services.network_time.gps_status.title')"
    >
      <DetailList
        v-if="facts.length > 0"
        :items="facts"
      />
      <p
        v-else
        class="mb-0"
      >
        {{ $t('services.network_time.gps_status.no_fields') }}
      </p>
      <v-btn
        v-if="info.map"
        class="mt-3"
        variant="text"
        :href="info.map"
        target="_blank"
        rel="noopener noreferrer"
        :text="$t('services.network_time.gps_status.map')"
      />
    </DetailSection>
    <Notice
      v-else-if="gps.data"
      variant="secondary"
    >
      {{ $t('services.network_time.gps_status.no_gps') }}
    </Notice>
  </ServicePage>
</template>
