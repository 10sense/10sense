<script setup lang="ts">
import { computed, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useDocumentVisibility, useTimeoutPoll } from '@vueuse/core'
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
const visibility = useDocumentVisibility()

// useTimeoutPoll waits for each round to finish, so slow requests never pile up.
const poll = useTimeoutPoll(() => store.refresh(), POLL_INTERVAL_MS, {
  immediate: false,
  immediateCallback: true,
})

const polling = computed(
  () => !paused.value && !unauthorized.value && visibility.value === 'visible'
)
watch(polling, (active) => (active ? poll.resume() : poll.pause()), { immediate: true })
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
      @click="store.reload()"
    >
      <v-icon
        :icon="mdiRefresh"
        class="me-2"
        aria-hidden="true"
      />
      {{ $t('common.refresh') }}
    </v-btn>
  </div>

  <div class="row g-3">
    <div class="col-xl-5">
      <SystemCard />
    </div>
    <div class="col-xl-7">
      <GatewaysCard />
    </div>
    <div class="col-12">
      <InterfacesCard />
    </div>
  </div>
</template>
