<script setup lang="ts">
/**
 * A card of grey bars where one will be: a title and `rows` lines, or as many
 * fields (a label over an input) with `fields`.
 */
withDefaults(defineProps<{ rows?: number; fields?: boolean }>(), { rows: 3 })

/** Of the lines, in per cent. */
const WIDTHS = [80, 65, 72, 55, 68]
</script>

<template>
  <div
    class="placeholder-card border rounded pa-4 mb-3"
    aria-hidden="true"
  >
    <v-skeleton-loader
      type="heading"
      width="35%"
      class="mb-3"
    />
    <div
      v-for="i in rows"
      :key="i"
      :class="fields ? 'mb-3' : 'mb-2'"
    >
      <template v-if="fields">
        <v-skeleton-loader
          type="text"
          width="25%"
        />
        <v-skeleton-loader
          type="text"
          class="field"
        />
      </template>
      <v-skeleton-loader
        v-else
        type="text"
        :width="`${WIDTHS[(i - 1) % WIDTHS.length]}%`"
      />
    </div>
  </div>
</template>

<style scoped>
/* CSS kept: v-skeleton-loader has no prop for a line's height. A field's
   input is taller than a line of text. */
.field :deep(.v-skeleton-loader__text) {
  height: 2.25rem;
}
</style>
