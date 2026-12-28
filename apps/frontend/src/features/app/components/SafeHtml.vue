<script setup lang="ts">
/**
 * HTML cleaned with `safeHtml` (lib/safeHtml): release notes, a note's
 * markdown. Only cleaned HTML may be passed, as it is shown as it is.
 */
defineProps<{ html: string }>()
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div
    class="safe-html text-break"
    v-html="html"
  />
</template>

<style scoped>
/* CSS kept: the HTML is not ours and has no classes, so Vuetify's utilities
   cannot reach it. A list's indent, which the reset takes away. */
.safe-html :deep(:is(ul, ol)) {
  padding-left: 1.25rem;
}
</style>
