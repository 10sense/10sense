<script setup lang="ts">
import { useId } from 'vue'
import { useLoadState } from '@/features/app/composables/useLoadState'
import type { ChartConfig } from './chartjs'
import ChartView from './ChartView.vue'

/**
 * A chart under its title, or a placeholder until there is data, or a note
 * that there is none; dimmed while it loads again.
 */
const {
  title,
  config,
  loading = false,
  empty = false,
  height = 220,
} = defineProps<{
  /** '' while there is nothing at all: a placeholder for it. */
  title: string
  /** None for a placeholder. */
  config?: ChartConfig
  /** A placeholder until there is data, then the chart dimmed. */
  loading?: boolean
  /** No data to draw. */
  empty?: boolean
  /** Of the plot, in pixels. */
  height?: number
}>()
/** After the title. */
defineSlots<{ controls?(): unknown }>()

const titleId = useId()
const state = useLoadState(
  () => loading,
  () => !empty
)
</script>

<template>
  <section
    class="border rounded pa-4"
    :aria-labelledby="titleId"
    :aria-busy="loading || undefined"
  >
    <div class="d-flex flex-wrap align-center gc-2 gr-1 mb-2">
      <h2
        :id="titleId"
        class="text-body-large font-weight-semibold mb-0"
      >
        <v-skeleton-loader
          v-if="!title"
          type="text"
          width="12rem"
          aria-hidden="true"
        />
        <template v-else>{{ title }}</template>
      </h2>
      <slot name="controls" />
    </div>
    <v-skeleton-loader
      v-if="state === 'placeholder'"
      type="image"
      :height="height"
      aria-hidden="true"
    />
    <p
      v-else-if="state === 'empty'"
      class="text-medium-emphasis mb-0"
    >
      {{ $t('app.charts.no_data') }}
    </p>
    <ChartView
      v-else-if="config"
      :label="title"
      :config="config"
      :height="height"
      :dimmed="state === 'reloading'"
    />
  </section>
</template>
