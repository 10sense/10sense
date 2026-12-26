<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { severityColor } from '@/features/app/components/table/status'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import { isIp } from '@/features/app/validation/net'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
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
  <RecordDrawer
    :record="peer"
    :loaded="!!store.report.data"
    :failed="!!store.report.error"
    :denied="store.report.denied"
    :title="$t('services.network_time.status.title_one')"
    :close-to="servicesPaths.networkTimeStatus"
  >
    <template #default="{ record: peer }">
      <v-card v-if="status">
        <v-card-item>
          <v-card-title
            tag="h2"
            class="text-title-large text-break"
          >
            <IpAddressLabel
              :address="peer.server"
              :context="{ name: 'address' }"
            />
            <v-status-chip
              :color="severityColor(status.severity)"
              class="ml-2"
            >
              {{ store.statusName(peer) || peer.status }}
            </v-status-chip>
          </v-card-title>
          <v-card-subtitle
            v-if="description"
            class="text-wrap"
          >
            {{ description }}
          </v-card-subtitle>
        </v-card-item>
        <v-divider />
        <v-list
          bg-color="transparent"
          :lines="false"
        >
          <template
            v-for="[label, value] in facts"
            :key="label"
          >
            <v-list-subheader class="text-medium-emphasis text-label-medium">
              {{ label }}
            </v-list-subheader>
            <v-list-item class="text-high-emphasis">
              <!-- The reference id: an address, or a code such as `.GPS.`. -->
              <IpAddressLabel
                v-if="isIp(value)"
                :address="value"
                :context="{ name: 'address' }"
              />
              <template v-else>{{ value }}</template>
            </v-list-item>
          </template>
        </v-list>
      </v-card>
    </template>
  </RecordDrawer>
</template>
