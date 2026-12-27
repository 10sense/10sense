<script setup lang="ts">
import { computed } from 'vue'
import { mdiCircle } from '@mdi/js'
import { useConnectionStore } from '../../stores/connectionStore'

/** Names the firewall (in plugin mode, the one in the address bar) and says whether it answers. */
const connection = useConnectionStore()
const hostname = window.location.hostname

/** The dot's theme colour; grey while not known. */
const colour = computed(
  () =>
    ({ unknown: 'grey', online: 'success', slow: 'warning', offline: 'error' })[connection.state]
)
</script>

<template>
  <div class="d-flex align-center ga-2 px-3 overflow-hidden">
    <v-icon
      class="status-dot"
      :icon="mdiCircle"
      :color="colour"
      size="10"
      aria-hidden="true"
    />
    <span
      class="text-body-small text-truncate"
      :title="hostname"
      >{{ hostname }}</span
    >
    <span
      class="d-sr-only"
      role="status"
    >
      <template v-if="connection.state === 'online'">{{ $t('app.top_bar.connected') }}</template>
      <template v-else-if="connection.state === 'slow'">{{ $t('app.top_bar.slow') }}</template>
      <template v-else-if="connection.state === 'offline'">{{
        $t('app.top_bar.disconnected')
      }}</template>
      <template v-else>{{ $t('app.top_bar.checking') }}</template>
    </span>
  </div>
</template>
