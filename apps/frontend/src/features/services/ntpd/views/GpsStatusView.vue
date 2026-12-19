<script setup lang="ts">
import { computed, onMounted } from 'vue'
import ClipboardCopyButton from '@/features/app/components/ClipboardCopyButton.vue'
import EmptyListCard from '@/features/app/components/EmptyListCard.vue'
import { usePolling } from '@/features/reporting/composables/usePolling'
import ServicePage from '../../components/ServicePage.vue'
import { useNtpdStatusStore } from '../stores/status'

/** Where the GPS clock is and how many satellites it sees (upstream's GPS Information). */
const store = useNtpdStatusStore()
const { gps } = store
onMounted(() => void gps.load())
usePolling(() => gps.load(), 30_000)

const info = computed(() => gps.data?.info ?? null)
/** A valid fix that carries none of the values below. */
const bare = computed(
  () => !info.value?.latitude && !info.value?.altitude && !info.value?.satellites
)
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
            bg-color="transparent"
            :lines="false"
          >
            <template v-if="info.latitude && info.longitude">
              <v-list-subheader class="text-medium-emphasis text-label-medium">
                {{ $t('services.network_time.gps_status.latitude') }}
              </v-list-subheader>
              <v-list-item class="text-high-emphasis"
                >{{ info.latitude.decimal }} ({{ info.latitude.position }})</v-list-item
              >
              <v-list-subheader class="text-medium-emphasis text-label-medium">
                {{ $t('services.network_time.gps_status.longitude') }}
              </v-list-subheader>
              <v-list-item class="text-high-emphasis"
                >{{ info.longitude.decimal }} ({{ info.longitude.position }})</v-list-item
              >
            </template>
            <template v-if="info.altitude">
              <v-list-subheader class="text-medium-emphasis text-label-medium">
                {{ $t('services.network_time.gps_status.altitude') }}
              </v-list-subheader>
              <v-list-item class="text-high-emphasis">{{ info.altitude }}</v-list-item>
            </template>
            <template v-if="info.satellites">
              <v-list-subheader class="text-medium-emphasis text-label-medium">
                {{ $t('services.network_time.gps_status.satellites') }}
              </v-list-subheader>
              <v-list-item class="text-high-emphasis">
                <span v-if="info.satellites.inView">{{
                  $t('services.network_time.gps_status.satellites_in_view', {
                    count: info.satellites.inView,
                  })
                }}</span>
                <span v-if="info.satellites.inView && info.satellites.inUse">, </span>
                <span v-if="info.satellites.inUse">{{
                  $t('services.network_time.gps_status.satellites_in_use', {
                    count: info.satellites.inUse,
                  })
                }}</span>
              </v-list-item>
            </template>
            <v-list-item
              v-if="bare"
              class="text-disabled"
              :subtitle="$t('services.network_time.gps_status.no_fields')"
            />
          </v-list>
          <template v-if="info.map">
            <v-divider />
            <v-card-actions>
              <ClipboardCopyButton
                v-if="info.location"
                :content="info.location"
                >{{ $t('services.network_time.gps_status.copy_location') }}</ClipboardCopyButton
              >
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
