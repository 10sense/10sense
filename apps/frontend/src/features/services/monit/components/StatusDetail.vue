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
        <v-row
          tag="dl"
          dense
          class="mb-0"
        >
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.monit.status.columns.type') }}
            </dt>
            <dd class="mb-0">{{ service.type }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.monit.status.columns.status') }}
            </dt>
            <dd class="mb-0">
              <v-status-chip :color="severityColor(variant)">{{ service.status }}</v-status-chip>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.monit.status.monitoring_status') }}
            </dt>
            <dd class="mb-0">{{ service.monitoring }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.monit.status.collected') }}
            </dt>
            <dd class="mb-0">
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
            </dd>
          </v-col>
        </v-row>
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
        <v-row
          tag="dl"
          dense
          class="mb-0"
        >
          <v-col
            tag="div"
            cols="12"
            v-for="(row, index) in service.details"
            :key="index"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ row.label }}
            </dt>
            <dd class="mb-0 text-break">{{ row.value }}</dd>
          </v-col>
        </v-row>
      </section>
    </template>
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
