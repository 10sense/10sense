<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import { computed } from 'vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import { formatDateTime } from '@/lib/format'
import { servicesPaths } from '../../paths'
import { monitStatus } from '../statusDot'
import { useMonitStatusStore } from '../stores/status'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

/** A service as Monit reports it, read-only: its state, and every value it checked. */
const props = defineProps<{ id: string }>()
const store = useMonitStatusStore()

const service = computed(() => store.rows.find(({ name }) => name === props.id))
const variant = computed(() => (service.value ? monitStatus(service.value).severity : 'secondary'))
</script>

<template>
  <DetailDrawer
    :loading="!service && !store.report.data && !store.report.error"
    :title="$t('services.monit.status.title_one')"
    :close-to="servicesPaths.monitStatus"
  >
    <template v-if="service">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          <CopyableLabel>{{ service.name }}</CopyableLabel>
        </h2>
        <FactList>
          <FactItem :label="$t('services.monit.status.columns.type')">{{ service.type }}</FactItem>
          <FactItem :label="$t('services.monit.status.columns.status')">
            <v-status-chip :color="severityColor(variant)">{{ service.status }}</v-status-chip>
          </FactItem>
          <FactItem :label="$t('services.monit.status.monitoring_status')">{{
            service.monitoring
          }}</FactItem>
          <FactItem :label="$t('services.monit.status.collected')">
            <CopyableLabel
              v-if="service.collected !== null"
              :content="formatDateTime(service.collected)"
            >
              <RelativeTime :time="service.collected" />
            </CopyableLabel>
            <span
              v-else
              class="text-disabled"
              >–</span
            >
          </FactItem>
        </FactList>
      </section>
      <section
        v-if="service.details.length > 0"
        class="border rounded pa-4 mb-3"
        aria-labelledby="monit-status-details"
      >
        <h2
          id="monit-status-details"
          class="text-body-large font-weight-semibold mb-3"
        >
          {{ $t('services.monit.status.details') }}
        </h2>
        <FactList>
          <FactItem
            v-for="(row, index) in service.details"
            :key="index"
            :label="row.label"
            wide
          >
            {{ row.value }}
          </FactItem>
        </FactList>
      </section>
    </template>
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
