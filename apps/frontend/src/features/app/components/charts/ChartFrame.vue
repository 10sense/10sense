<script setup lang="ts">
import { computed } from 'vue'
import { useDisplay } from 'vuetify'
import type { Message } from '@shared/i18n/message'
import type { ChartConfig, PlotKind } from './chartjs'
import ChartCard from './ChartCard.vue'
import ChartView from './ChartView.vue'
import PlotPlaceholder from './PlotPlaceholder.vue'

/**
 * A chart under its title. `config` says what is drawn: a picture of a plot
 * while there is none yet, a note that there is no data, or the chart, dimmed
 * while it loads again. When a load failed, the reason over the chart or the
 * picture, until one works.
 */
const {
  title,
  config,
  plot = 'line',
  loading = false,
  error = null,
  ratio,
} = defineProps<{
  /** null while it is not known: a placeholder for it. */
  title: string | null
  /**
   * The chart; undefined while there is none yet and one is on its way (see
   * `chartOf`), null when a load said that there is no data.
   */
  config: ChartConfig | null | undefined
  /** The kind of plot pictured while there is no chart yet. */
  plot?: PlotKind
  /** The data loads again: the chart drawn is dimmed, a note that there is none gives way to the picture. */
  loading?: boolean
  /** Why the data did not load: over what is drawn. */
  error?: Message[] | null
  /**
   * The plot's width to its height. By default wide where a frame has room,
   * and higher for its width where frames are narrow: a wide plot is too low
   * to read there.
   */
  ratio?: number
}>()
/** After the title. */
defineSlots<{ controls?(): unknown }>()

/**
 * Frames are narrow on a phone, and at `lg`, where they are first side by side
 * (`ChartGrid`). By the window, which is known before the frame is drawn: a
 * ratio by the frame's own width comes after it, and the frame would be seen to change.
 */
const { xs, lg } = useDisplay()
const shape = computed(() => ratio ?? (xs.value ? 16 / 9 : lg.value ? 5 / 2 : 13 / 4))

/** For the first chart, which no `loading` says: a live chart has none. */
const isWaiting = computed(() => config === undefined && !error)
/** Said by the last load; while the next one runs, that is not known of it. */
const isEmpty = computed(() => config === null && !loading)
</script>

<template>
  <ChartCard
    :title="title"
    :error="error"
    :empty="isEmpty"
    :busy="loading || isWaiting"
  >
    <template #controls><slot name="controls" /></template>
    <ChartView
      v-if="config"
      :label="title ?? ''"
      :config="config"
      :ratio="shape"
      :dimmed="loading"
    />
    <PlotPlaceholder
      v-else
      :type="plot"
      :ratio="shape"
      :still="!!error"
    />
  </ChartCard>
</template>
