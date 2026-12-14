<script setup lang="ts">
import { computed } from 'vue'
import { useIntervalFn } from '@vueuse/core'
import { useConnectionStore } from '../stores/connectionStore'

/** Names the firewall (in plugin mode, the one in the address bar) and says whether it answers. */
const connection = useConnectionStore()
const hostname = window.location.hostname

useIntervalFn(connection.check, 30_000, { immediateCallback: true })

const severity = computed(
  () => ({ unknown: 'secondary', online: 'success', offline: 'danger' })[connection.state]
)
</script>

<template>
  <div class="d-flex align-items-center gap-2 px-3">
    <span
      class="status-dot"
      :class="`bg-${severity}`"
      aria-hidden="true"
    />
    <span class="small">{{ hostname }}</span>
    <span
      class="visually-hidden"
      role="status"
    >
      <template v-if="connection.state === 'online'">{{ $t('app.top_bar.connected') }}</template>
      <template v-else-if="connection.state === 'offline'">{{
        $t('app.top_bar.disconnected')
      }}</template>
      <template v-else>{{ $t('app.top_bar.checking') }}</template>
    </span>
  </div>
</template>

<style scoped>
.status-dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
}
</style>
