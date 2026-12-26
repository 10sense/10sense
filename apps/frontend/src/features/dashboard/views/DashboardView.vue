<script setup lang="ts">
import { shallowRef } from 'vue'
import { storeToRefs } from 'pinia'
import { useBackgroundPoll } from '@/features/app/composables/useBackgroundPoll'
import { useAppStore } from '@/features/app/stores/appStore'
import { useDashboardStore } from '../stores/dashboardStore'
import SystemCard from '../components/SystemCard.vue'
import InterfacesCard from '../components/InterfacesCard.vue'
import GatewaysCard from '../components/GatewaysCard.vue'
import { mdiPause, mdiPlay, mdiRefresh } from '@mdi/js'

// The default tick of upstream's dashboard widgets.
const POLL_INTERVAL_MS = 10_000

const store = useDashboardStore()
const { paused, lastUpdated } = storeToRefs(store)
const { unauthorized } = storeToRefs(useAppStore())

useBackgroundPoll(() => store.refresh(), POLL_INTERVAL_MS, {
  enabled: () => !paused.value && !unauthorized.value,
})

/** The button shows that it works; the poll stays quiet. */
const reloading = shallowRef(false)
async function reload() {
  reloading.value = true
  try {
    await store.reload()
  } finally {
    reloading.value = false
  }
}
</script>

<template>
  <div class="d-flex flex-wrap align-center ga-2 mb-3">
    <h1 class="text-headline-medium mb-0 me-auto">{{ $t('dashboard.title') }}</h1>
    <span
      v-if="lastUpdated"
      class="text-medium-emphasis text-body-small"
    >
      {{ $t('dashboard.last_updated', { time: lastUpdated }) }}
    </span>
    <v-btn
      variant="tonal"
      @click="paused = !paused"
    >
      <v-icon
        :icon="paused ? mdiPlay : mdiPause"
        class="me-2"
        aria-hidden="true"
      />
      {{ paused ? $t('dashboard.actions.resume') : $t('dashboard.actions.pause') }}
    </v-btn>
    <v-btn
      color="primary"
      variant="flat"
      :loading="reloading"
      @click="reload"
    >
      <v-icon
        :icon="mdiRefresh"
        class="me-2"
        aria-hidden="true"
      />
      {{ $t('common.refresh') }}
    </v-btn>
  </div>

  <v-row>
    <v-col cols="5">
      <SystemCard />
    </v-col>
    <v-col cols="7">
      <GatewaysCard />
    </v-col>
    <v-col cols="12">
      <InterfacesCard />
    </v-col>
  </v-row>
</template>
