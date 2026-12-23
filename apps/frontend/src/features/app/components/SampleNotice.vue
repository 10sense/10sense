<script setup lang="ts">
import Notice from './Notice.vue'

/**
 * Says that what a page or drawer shows are samples, as this OPNsense release has
 * no API for it yet. `TabPage`'s `sample` adds it to a tab; a drawer over one adds
 * its own, as it covers the tab's.
 */
</script>

<template>
  <Notice>{{ $t('app.sample.notice') }}</Notice>
</template>
