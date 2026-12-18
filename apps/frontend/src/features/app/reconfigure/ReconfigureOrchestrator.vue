<script setup lang="ts">
/**
 * Owns what is pending across the app: provides `ReconfigureContext` to
 * everything inside the app shell (see `useReconfigure`), over the reconfigure
 * store. Renders nothing of its own.
 */
import { provide } from 'vue'
import { createReconfigure, reconfigureKey } from './context'

const context = createReconfigure()
provide(reconfigureKey, context)
</script>

<template>
  <slot />
</template>
