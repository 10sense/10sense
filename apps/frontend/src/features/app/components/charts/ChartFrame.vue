<script setup lang="ts">
import { computed, useId } from 'vue'
import { useLoadState } from '@/features/app/composables/useLoadState'
import type { ChartConfig } from './chartjs'
import DeniedNotice from '../DeniedNotice.vue'
import ChartView from './ChartView.vue'
import PlotPlaceholder from './PlotPlaceholder.vue'

/**
 * A chart under its title, or a placeholder until there is data, or a note
 * that there is none; dimmed while it loads again. Only its title when its
 * data did not load (the tab says why).
 */
const {
  title,
  config,
  loading = false,
  empty = false,
  failed = undefined,
  denied = false,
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
  /** The data did not load; by default, whether the tab's load failed. */
  failed?: boolean
  /** The firewall refused the data: that in place of the plot. */
  denied?: boolean
  /** Of the plot, in pixels. */
  height?: number
}>()
/** After the title. */
defineSlots<{ controls?(): unknown }>()

const titleId = useId()
const state = useLoadState(
  () => loading,
  () => !empty,
  () => failed
)
/** A picture of a plot for lines and dots (and a chart not known yet); a box for the rest. */
const plot = computed(() => {
  const type = config?.type ?? 'line'
  return type === 'line' || type === 'scatter' ? type : undefined
})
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
    <DeniedNotice v-if="denied" />
    <PlotPlaceholder
      v-else-if="state === 'placeholder' && plot"
      :height="height"
      :dots="plot === 'scatter'"
    />
    <v-skeleton-loader
      v-else-if="state === 'placeholder'"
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
      v-else-if="config && state !== 'failed'"
      :label="title"
      :config="config"
      :height="height"
      :dimmed="state === 'reloading'"
    />
  </section>
</template>
