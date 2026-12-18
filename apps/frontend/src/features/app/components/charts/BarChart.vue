<script setup lang="ts">
import { computed, useId } from 'vue'
import { useLoadState } from '@/features/app/composables/useLoadState'
import type { Bar } from './chart'

/** A ranking: a list of bars, each with its value written out. */
const props = defineProps<{
  title: string
  bars: Bar[]
  format: (value: number) => string
  /** Placeholder bars until there are bars, then the bars dimmed. */
  loading?: boolean
}>()

/** Of the placeholder bars, in per cent. */
const PLACEHOLDERS = [90, 70, 55, 40, 30]

const titleId = useId()
const state = useLoadState(
  () => props.loading,
  () => props.bars.length > 0
)
const max = computed(() => Math.max(1, ...props.bars.map(({ value }) => value)))
</script>

<template>
  <section
    class="border rounded pa-4"
    :aria-labelledby="titleId"
    :aria-busy="loading || undefined"
  >
    <h2
      :id="titleId"
      class="text-body-large font-weight-semibold mb-3"
    >
      {{ title }}
    </h2>
    <ol
      v-if="state === 'placeholder'"
      class="list-none mb-0"
      aria-hidden="true"
    >
      <li
        v-for="width in PLACEHOLDERS"
        :key="width"
        class="mb-2"
      >
        <v-skeleton-loader
          type="text"
          :width="`${width}%`"
        />
      </li>
    </ol>
    <p
      v-else-if="state === 'empty'"
      class="text-medium-emphasis mb-0"
    >
      {{ $t('app.charts.no_data') }}
    </p>
    <ol
      v-else
      class="list-none mb-0"
      :class="{ 'opacity-50': state === 'reloading' }"
    >
      <li
        v-for="({ label, value, note }, i) in bars"
        :key="i"
        class="mb-2"
      >
        <div class="d-flex justify-space-between ga-3 text-body-small">
          <span class="text-break">{{ label }}</span>
          <span class="text-no-wrap text-medium-emphasis">{{ note ?? format(value) }}</span>
        </div>
        <div
          class="bar"
          :style="{ width: `${(value / max) * 100}%` }"
        />
      </li>
    </ol>
  </section>
</template>

<style scoped>
/* CSS kept: a bar drawn by size; there is no Vuetify component for it. */
.bar {
  height: 8px;
  min-width: 2px;
  border-radius: 0 4px 4px 0;
  background: rgb(var(--v-theme-data-1));
}
</style>
