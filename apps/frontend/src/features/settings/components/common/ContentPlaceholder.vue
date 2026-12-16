<script setup lang="ts">
/**
 * Glowing bars in the shape of content that is still loading, read out as
 * loading. `lines` are the bars' widths in per cent, one per line.
 */
defineProps<{ lines: number[] }>()
</script>

<template>
  <div class="mb-3">
    <p
      v-for="(width, index) in lines"
      :key="index"
      class="mb-2"
      aria-hidden="true"
    >
      <v-skeleton-loader
        :width="width"
        type="text"
      />
    </p>
    <span
      class="d-sr-only"
      role="status"
      >{{ $t('common.loading') }}</span
    >
  </div>
</template>
