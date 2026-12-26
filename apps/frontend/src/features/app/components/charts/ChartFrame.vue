<script setup lang="ts">
import { computed, useId } from 'vue'
import type { Message } from '@shared/i18n/message'
import { useLoadState } from '@/features/app/composables/useLoadState'
import type { ChartConfig } from './chartjs'
import LoadErrorNotice from '../LoadErrorNotice.vue'
import ChartView from './ChartView.vue'
import PlotPlaceholder from './PlotPlaceholder.vue'

/**
 * A chart under its title, or a placeholder until there is data, or a note
 * that there is none; dimmed while it loads again. When a load failed,
 * the reason in place of the plot until one works.
 */
const {
  title,
  config,
  loading = false,
  empty = false,
  error = null,
  height = 220,
} = defineProps<{
  /** '' while there is nothing at all: a placeholder for it. */
  title: string
  /** None for a placeholder. */
  config?: ChartConfig
  /** A placeholder until there is data, then the chart dimmed. */
  loading?: boolean
  /** No data to draw; null while that is not known: no answer yet, or a first load that failed. */
  empty?: boolean | null
  /** Why the data did not load: in place of what was drawn before, too. */
  error?: Message[] | null
  /** Of the plot, in pixels. */
  height?: number
}>()
/** After the title. */
defineSlots<{ controls?(): unknown }>()

const titleId = useId()
const state = useLoadState(
  () => loading,
  () => (empty === null ? null : !empty)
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
    <LoadErrorNotice
      v-if="error"
      :error="error"
    />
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
      v-else-if="config && state !== 'unknown'"
      :label="title"
      :config="config"
      :height="height"
      :dimmed="state === 'reloading'"
    />
  </section>
</template>
