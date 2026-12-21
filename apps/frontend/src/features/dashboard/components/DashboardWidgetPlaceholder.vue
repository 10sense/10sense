<script setup lang="ts">
import WidgetFrame from './WidgetFrame.vue'

/**
 * A widget the firewall offers but 10sense cannot draw, such as one from a
 * plugin. It keeps its place in the layout, so saving here does not drop it
 * from the upstream dashboard; while editing it can be removed.
 */
defineProps<{
  /** Upstream's script for it, relative to `UPSTREAM_WIDGETS`. */
  module: string
}>()

/** Where upstream's DashboardController looks for widget scripts. */
const UPSTREAM_WIDGETS = '/usr/local/opnsense/www/js/widgets/'
</script>

<template>
  <WidgetFrame>
    <p class="mb-2">{{ $t('dashboard.placeholder.text') }}</p>
    <code class="text-body-small text-break">{{ UPSTREAM_WIDGETS + module }}</code>
  </WidgetFrame>
</template>
