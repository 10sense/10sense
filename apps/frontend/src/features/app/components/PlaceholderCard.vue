<script setup lang="ts">
import { BPlaceholder } from 'bootstrap-vue-next'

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
    class="card card-body mb-3"
    aria-hidden="true"
  >
    <BPlaceholder
      class="mb-3"
      animation="glow"
      :width="35"
    />
    <div
      v-for="i in rows"
      :key="i"
      :class="fields ? 'mb-3' : 'mb-2'"
    >
      <template v-if="fields">
        <BPlaceholder
          animation="glow"
          size="sm"
          :width="25"
        />
        <BPlaceholder
          class="field"
          animation="glow"
          :width="100"
        />
      </template>
      <BPlaceholder
        v-else
        animation="glow"
        :width="WIDTHS[(i - 1) % WIDTHS.length]"
      />
    </div>
  </div>
</template>

<style scoped>
.field :deep(.placeholder) {
  height: 2.25rem;
  opacity: 0.11;
}
</style>
