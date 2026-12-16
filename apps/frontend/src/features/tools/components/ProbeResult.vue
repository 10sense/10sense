<script setup lang="ts">
import type { ProbeSlice } from '../stores/toolsStore'

/** Progress and the response of a port probe: the outcome and the server's text. */
defineProps<{ running: boolean; result: ProbeSlice['result'] }>()
</script>

<template>
  <div role="status">
    <p
      v-if="running"
      class="text-medium-emphasis"
    >
      {{ $t('tools.probe.running') }}
    </p>
    <section
      v-else-if="result"
      aria-labelledby="probe-response"
    >
      <h2
        id="probe-response"
        class="text-title-medium"
      >
        {{ $t('tools.probe.response') }}
      </h2>
      <p
        v-if="result.message"
        class="text-mono text-break"
      >
        {{ result.message }}
      </p>
      <pre
        v-if="result.payload"
        class="border rounded pa-2"
        >{{ result.payload }}</pre
      >
    </section>
  </div>
</template>
