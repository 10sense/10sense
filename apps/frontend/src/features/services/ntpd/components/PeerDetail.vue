<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { severityColor } from '@/features/app/components/table/status'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import DetailList from '@/features/app/components/DetailList.vue'
import DetailSection from '@/features/app/components/DetailSection.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import { servicesPaths } from '../../paths'
import { peerStatus } from '../statusDot'
import { useNtpdStatusStore } from '../stores/status'

/** A peer as ntpd reports it, read-only: its state and the figures of its last poll. */
const props = defineProps<{ id: string }>()
const store = useNtpdStatusStore()
const { t } = useTranslation()

const peer = computed(() => store.rows.find(({ server }) => server === props.id))
const meta = computed(() => store.report.data?.meta)
const status = computed(() =>
  peer.value ? peerStatus(peer.value, store.statusName(peer.value)) : null
)
const description = computed(() =>
  peer.value ? meta.value?.status[peer.value.status]?.description : ''
)

/** What each figure means is the firewall's text (`/ntpd/service/meta`), shown by its label. */
const facts = computed<[string, string][]>(() => {
  const row = peer.value
  if (!row) return []
  return [
    [t('services.network_time.status.columns.refid'), row.refid],
    [t('services.network_time.status.columns.stratum'), row.stratum],
    [
      t('services.network_time.status.columns.type'),
      meta.value?.connectionType[row.type]
        ? `${row.type}: ${meta.value.connectionType[row.type]}`
        : row.type,
    ],
    [t('services.network_time.status.columns.when'), row.when],
    [t('services.network_time.status.columns.poll'), row.poll],
    [t('services.network_time.status.columns.reach'), row.reach],
    [t('services.network_time.status.columns.delay'), row.delay],
    [t('services.network_time.status.columns.offset'), row.offset],
    [t('services.network_time.status.columns.jitter'), row.jitter],
  ]
})
</script>

<template>
  <DetailDrawer
    :loading="!peer && !store.report.data && !store.report.error"
    :title="$t('services.network_time.status.title_one')"
    :close-to="servicesPaths.networkTimeStatus"
  >
    <template v-if="peer && status">
      <DetailSection>
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          <CopyableLabel>{{ peer.server }}</CopyableLabel>
        </h2>
        <v-status-chip :color="severityColor(status.severity)">
          {{ store.statusName(peer) || peer.status }}
        </v-status-chip>
        <p
          v-if="description"
          class="text-body-medium text-medium-emphasis mt-3 mb-0"
        >
          {{ description }}
        </p>
      </DetailSection>
      <DetailSection :legend="$t('services.network_time.status.details')">
        <DetailList :items="facts" />
      </DetailSection>
    </template>
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
