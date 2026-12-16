<script setup lang="ts">
import { computed, ref, useId, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import { useLoadState } from '@/features/app/composables/useLoadState'
import PlotPlaceholder from './PlotPlaceholder.vue'
import { i18next } from '@shared/i18n'
import { dataColor } from '@/features/app/dataColors'
import { formatMeasure } from '@/lib/format'
import { linearTicks, type TimeSeries } from './chart'

/**
 * Values over time as lines (areas when stacked). Pointing at it, or the arrow
 * keys, show every series' value at one time.
 */
const props = withDefaults(
  defineProps<{
    title: string
    /** In milliseconds, ascending: one per value of each series. */
    times: number[]
    series: TimeSeries[]
    format?: (value: number) => string
    stacked?: boolean
    logarithmic?: boolean
    /** A placeholder until there are values, then the lines dimmed. */
    loading?: boolean
  }>(),
  { format: formatMeasure }
)
/** After the title. */
defineSlots<{ controls?(): unknown }>()

const HEIGHT = 220
const MARGIN = { top: 8, right: 12, bottom: 24, left: 72 }

const titleId = useId()
const state = useLoadState(
  () => props.loading,
  () => props.times.length > 0
)
const box = useTemplateRef<HTMLElement>('box')
const { width } = useElementSize(box)

const plotWidth = computed(() => Math.max(0, width.value - MARGIN.left - MARGIN.right))
const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom
const last = computed(() => props.times.length - 1)
const start = computed(() => props.times[0] ?? 0)
const span = computed(() => Math.max(1, (props.times[last.value] ?? 0) - start.value))

/** Each series with the values it starts from: the ones below it in a stack. */
const layers = computed(() => {
  let floor = props.times.map(() => 0)
  return props.series.map((series) => {
    const bottom = floor
    const top = series.values.map((value, i) =>
      props.stacked ? (value ?? 0) + (bottom[i] ?? 0) : value
    )
    if (props.stacked) floor = top.map((value) => value ?? 0)
    return { ...series, bottom, top }
  })
})

const extent = computed(() => {
  let [low, high] = [0, 0]
  for (const { top } of layers.value) {
    for (const value of top) {
      if (value === null) continue
      if (value < low) low = value
      if (value > high) high = value
    }
  }
  return { low, high: low === high ? 1 : high }
})
const ticks = computed(() => {
  const { low, high } = extent.value
  if (!props.logarithmic) return linearTicks(low, high)
  const top = Math.max(1, Math.ceil(Math.log10(Math.max(1, high))))
  const step = Math.max(1, Math.ceil(top / 4))
  const powers = Array.from({ length: Math.ceil(top / step) }, (_, i) => 10 ** ((i + 1) * step))
  return [0, ...powers]
})
const min = computed(() => ticks.value[0] ?? 0)
const max = computed(() => ticks.value[ticks.value.length - 1] ?? 1)

const x = (i: number) =>
  MARGIN.left + (((props.times[i] ?? 0) - start.value) / span.value) * plotWidth.value
function y(value: number): number {
  const share = props.logarithmic
    ? // From 1 on; what is less, is near the bottom.
      Math.log10(1 + Math.max(0, value)) / Math.log10(1 + max.value)
    : (value - min.value) / (max.value - min.value)
  return MARGIN.top + plotHeight * (1 - share)
}
/** Interrupted where there is no value. */
function path(values: (number | null)[]): string {
  let isPen = false
  return values
    .map((value, i) => {
      if (value === null) {
        isPen = false
        return ''
      }
      const command = isPen ? 'L' : 'M'
      isPen = true
      return `${command}${x(i).toFixed(1)},${y(value).toFixed(1)}`
    })
    .join('')
}

const shapes = computed(() =>
  layers.value.map(({ name, slot, bottom, top }) => {
    const back = bottom
      .map((v, i) => `L${x(i).toFixed(1)},${y(v).toFixed(1)}`)
      .reverse()
      .join('')
    const hasArea = props.stacked || (props.series.length === 1 && !top.includes(null))
    return { name, slot, line: path(top), area: hasArea ? `${path(top)}${back}Z` : undefined }
  })
)

const DAY = 86_400_000
const timeFormat = computed(() => {
  const step = span.value / Math.max(1, last.value)
  const options: Intl.DateTimeFormatOptions =
    span.value > 2 * DAY
      ? { month: 'short', day: 'numeric' }
      : { hour: '2-digit', minute: '2-digit', ...(step < 60_000 && { second: '2-digit' }) }
  return new Intl.DateTimeFormat(i18next.language, options)
})
const dateFormat = new Intl.DateTimeFormat(i18next.language, {
  dateStyle: 'medium',
  timeStyle: 'medium',
})

/** About one label per 90 px, anchored inwards at the ends. */
const xLabels = computed(() => {
  if (last.value < 1) return []
  const wanted = Math.max(2, Math.min(7, Math.floor(plotWidth.value / 90)))
  const labels = Array.from({ length: Math.min(wanted, props.times.length) }, (_, k) => k)
  const end = labels.length - 1
  return labels.map((k) => {
    const i = Math.round((k / end) * last.value)
    const anchor = k === 0 ? 'start' : k === end ? 'end' : 'middle'
    return { i, anchor, label: timeFormat.value.format(props.times[i]) }
  })
})

const pointedAt = ref<number | null>(null)
/** The data may have become shorter. */
const at = computed(() =>
  pointedAt.value === null || last.value < 0 ? null : Math.min(pointedAt.value, last.value)
)
function onPointer(event: PointerEvent) {
  if (last.value < 0) return
  const left = box.value?.getBoundingClientRect().left ?? 0
  const share = (event.clientX - left - MARGIN.left) / Math.max(1, plotWidth.value)
  const time = start.value + share * span.value
  // The first one at or after `time`, or the one before if that is nearer.
  let [low, high] = [0, last.value]
  while (low < high) {
    const middle = (low + high) >> 1
    if ((props.times[middle] ?? 0) < time) low = middle + 1
    else high = middle
  }
  const distance = (i: number) => Math.abs((props.times[i] ?? Infinity) - time)
  pointedAt.value = low > 0 && distance(low - 1) < distance(low) ? low - 1 : low
}
function move(by: number) {
  pointedAt.value = Math.min(last.value, Math.max(0, (at.value ?? last.value) + by))
}
const valueText = (series: TimeSeries, i: number) => {
  const value = series.values[i] ?? null
  return value === null ? '–' : (series.format ?? props.format)(value)
}
/** The box leans away from the edge it is close to. */
const tooltipStyle = computed(() => {
  if (at.value === null) return {}
  const left = x(at.value)
  return left > width.value / 2
    ? { right: `${width.value - left + 10}px` }
    : { left: `${left + 10}px` }
})
</script>

<template>
  <section
    class="border rounded pa-4 time-chart"
    :aria-labelledby="titleId"
  >
    <div class="d-flex flex-wrap align-center gc-2 gr-1 mb-2">
      <h2
        :id="titleId"
        class="text-body-large font-weight-semibold mb-0"
      >
        <!-- No title while there is nothing to show at all. -->
        <span
          v-if="!title"
          class="title-placeholder"
          aria-hidden="true"
          ><v-skeleton-loader type="text"
        /></span>
        <template v-else>{{ title }}</template>
      </h2>
      <slot name="controls" />
    </div>
    <ul
      v-if="series.length > 1"
      class="list-inline text-body-small text-medium-emphasis mb-1"
    >
      <li
        v-for="line in series"
        :key="line.name"
        class="list-inline-item"
      >
        <span
          class="line-key"
          :style="{ background: dataColor(line.slot).color }"
        />{{ line.name }}
      </li>
    </ul>
    <div
      ref="box"
      class="position-relative plot"
      :class="{ loading: state === 'reloading' }"
      :aria-busy="loading || undefined"
      role="group"
      tabindex="0"
      :aria-labelledby="titleId"
      @pointermove="onPointer"
      @pointerleave="pointedAt = null"
      @focus="pointedAt ??= last"
      @blur="pointedAt = null"
      @keydown.left.prevent="move(-1)"
      @keydown.right.prevent="move(1)"
    >
      <PlotPlaceholder
        v-if="state === 'placeholder'"
        :height="HEIGHT"
      />
      <p
        v-else-if="state === 'empty'"
        class="text-medium-emphasis mb-0"
      >
        {{ $t('app.charts.no_data') }}
      </p>
      <svg
        v-else-if="width"
        :width="width"
        :height="HEIGHT"
        aria-hidden="true"
      >
        <g
          v-for="tick in ticks"
          :key="tick"
        >
          <line
            class="grid"
            :x1="MARGIN.left"
            :x2="MARGIN.left + plotWidth"
            :y1="y(tick)"
            :y2="y(tick)"
          />
          <text
            :x="MARGIN.left - 8"
            :y="y(tick) + 4"
            text-anchor="end"
          >
            {{ format(tick) }}
          </text>
        </g>
        <text
          v-for="label in xLabels"
          :key="label.i"
          :x="x(label.i)"
          :y="HEIGHT - 6"
          :text-anchor="label.anchor"
        >
          {{ label.label }}
        </text>
        <g
          v-for="shape in shapes"
          :key="shape.name"
          :style="{ color: dataColor(shape.slot).color }"
        >
          <path
            v-if="shape.area"
            :d="shape.area"
            fill="currentColor"
            :fill-opacity="stacked ? 0.35 : 0.1"
          />
          <path
            class="line"
            :d="shape.line"
          />
        </g>
        <template v-if="at !== null">
          <line
            class="crosshair"
            :x1="x(at)"
            :x2="x(at)"
            :y1="MARGIN.top"
            :y2="MARGIN.top + plotHeight"
          />
          <template
            v-for="layer in layers"
            :key="layer.name"
          >
            <circle
              v-if="typeof layer.top[at] === 'number'"
              class="dot"
              :style="{ fill: dataColor(layer.slot).color }"
              :cx="x(at)"
              :cy="y(layer.top[at] ?? 0)"
              r="4"
            />
          </template>
        </template>
      </svg>
      <div
        v-if="at !== null"
        class="tip text-body-small border rounded pa-2"
        :style="tooltipStyle"
      >
        <div class="text-medium-emphasis">{{ dateFormat.format(times[at]) }}</div>
        <div
          v-for="line in series"
          :key="line.name"
          class="text-no-wrap"
        >
          <span
            class="line-key"
            :style="{ background: dataColor(line.slot).color }"
          /><strong>{{ valueText(line, at) }}</strong>
          <span class="text-medium-emphasis ms-2">{{ line.name }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.plot {
  min-height: 220px;
}
.loading svg {
  opacity: 0.5;
  transition: opacity 0.2s;
}
/* A percentage of the heading would be nothing: it is as wide as what is in it. */
.title-placeholder {
  display: inline-block;
  width: 12rem;
}
.plot:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
}
text {
  fill: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
}
.grid {
  stroke: rgba(var(--v-border-color), var(--v-border-opacity));
}
.crosshair {
  stroke: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.line {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.dot {
  stroke: rgb(var(--v-theme-surface));
  stroke-width: 2;
}
.line-key {
  display: inline-block;
  width: 0.9rem;
  height: 3px;
  margin-right: 0.4rem;
  border-radius: 2px;
  vertical-align: middle;
}
.tip {
  position: absolute;
  top: 0;
  z-index: 1;
  pointer-events: none;
  background: rgb(var(--v-theme-surface-light));
}
</style>
