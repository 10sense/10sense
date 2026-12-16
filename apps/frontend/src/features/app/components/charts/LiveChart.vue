<script setup lang="ts">
import { computed, ref, useId, useTemplateRef } from 'vue'
import { useElementSize, useRafFn } from '@vueuse/core'
import { i18next } from '@shared/i18n'
import { dataColor } from '@/features/app/dataColors'
import PlotPlaceholder from './PlotPlaceholder.vue'
import { linearTicks, type LiveSeries } from './chart'

/**
 * A chart of the last seconds that moves with the clock: lines, or dots for
 * what is only measured now and then. Its legend is elsewhere on the page: the
 * interfaces chosen.
 */
const props = defineProps<{
  title: string
  series: LiveSeries[]
  format: (value: number) => string
  /** How much time it shows. */
  seconds: number
  /** How far it runs behind (ms), so that the next values are there before they scroll in. */
  delay: number
  /** Dots instead of lines. */
  dots?: boolean
  /** The top of the scale; it fits the values by default. */
  max?: number
  /** No values yet: a placeholder for the plot. */
  loading?: boolean
}>()

const HEIGHT = 220
const MARGIN = { top: 8, right: 12, bottom: 24, left: 72 }

const titleId = useId()
const clipId = useId()
const box = useTemplateRef<HTMLElement>('box')
const { width } = useElementSize(box)

const plotWidth = computed(() => Math.max(0, width.value - MARGIN.left - MARGIN.right))
const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom
const bottom = MARGIN.top + plotHeight
const right = computed(() => MARGIN.left + plotWidth.value)
const span = computed(() => props.seconds * 1000)
const pxPerMs = computed(() => plotWidth.value / span.value)

const now = ref(Date.now())
useRafFn(() => (now.value = Date.now()), { fpsLimit: 30 })

/** The time at the right edge, and the one the drawing is made for. */
const edge = computed(() => now.value - props.delay)
const anchor = computed(() => Math.floor(edge.value / 1000) * 1000)

// Drawn anew once per second; in between, the drawing only shifts to the left.
const x = (time: number) => right.value - (anchor.value - time) * pxPerMs.value
const shift = computed(() => (edge.value - anchor.value) * pxPerMs.value)

const points = computed(() =>
  props.series.flatMap(({ name, slot, points }) =>
    points.map((point) => ({ ...point, name, slot }))
  )
)

/** The largest value in view. */
const peak = computed(() => {
  const since = anchor.value - span.value
  return Math.max(1, ...points.value.filter(({ time }) => time >= since).map((p) => p.value))
})
const ticks = computed(() =>
  props.max
    ? [0, 0.25, 0.5, 0.75, 1].map((share) => share * props.max!)
    : // Whole units: a scale of a few bits has no use for 0.25.
      linearTicks(0, peak.value, 1)
)
const top = computed(() => ticks.value[ticks.value.length - 1] ?? 1)
const y = (value: number) => MARGIN.top + plotHeight * (1 - value / top.value)

const lines = computed(() =>
  props.series.map(({ name, slot, points }) => {
    const line = points
      .map(({ time, value }, i) => `${i ? 'L' : 'M'}${x(time).toFixed(1)},${y(value).toFixed(1)}`)
      .join('')
    const [from, to] = [points[0]?.time ?? 0, points[points.length - 1]?.time ?? 0]
    const area = line && `${line}L${x(to)},${bottom}L${x(from)},${bottom}Z`
    return { name, slot, line, area }
  })
)

const clock = new Intl.DateTimeFormat(i18next.language, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})
const timeLabels = computed(() => {
  const step = 5000 * pxPerMs.value >= 80 ? 5000 : 10000
  const last = Math.floor((anchor.value + 1000) / step) * step
  return Array.from({ length: Math.ceil(span.value / step) + 2 }, (_, i) => last - i * step)
})

const pointer = ref<{ x: number; y: number } | null>(null)
function onPointer(event: PointerEvent) {
  const rect = box.value?.getBoundingClientRect()
  if (rect) pointer.value = { x: event.clientX - rect.left, y: event.clientY - rect.top }
}
/** The points the pointer is at: the nearest dot, or every line at the nearest time. */
const pointed = computed(() => {
  const at = pointer.value
  if (!at) return []
  const distance = (time: number) => Math.abs(x(time) - shift.value - at.x)
  const visible = points.value.filter(({ time }) => {
    const left = x(time) - shift.value
    return left >= MARGIN.left && left <= right.value
  })
  const far = (point: (typeof visible)[number]) =>
    props.dots ? Math.hypot(distance(point.time), y(point.value) - at.y) : distance(point.time)
  const nearest = visible.reduce<(typeof visible)[number] | undefined>(
    (best, point) => (best && far(best) <= far(point) ? best : point),
    undefined
  )
  if (!nearest) return []
  return props.dots ? [nearest] : visible.filter(({ time }) => time === nearest.time)
})
const tooltipStyle = computed(() => {
  const left = x(pointed.value[0]?.time ?? 0) - shift.value
  return left > width.value / 2
    ? { right: `${width.value - left + 10}px` }
    : { left: `${left + 10}px` }
})
</script>

<template>
  <section
    class="border rounded pa-4"
    :aria-labelledby="titleId"
  >
    <h2
      :id="titleId"
      class="text-body-large font-weight-semibold mb-2"
    >
      {{ title }}
    </h2>
    <div
      ref="box"
      class="position-relative plot"
      @pointermove="onPointer"
      @pointerleave="pointer = null"
    >
      <PlotPlaceholder
        v-if="loading"
        :height="HEIGHT"
        :dots="dots"
      />
      <svg
        v-else-if="width"
        :width="width"
        :height="HEIGHT"
        aria-hidden="true"
      >
        <clipPath :id="clipId">
          <rect
            :x="MARGIN.left"
            y="0"
            :width="plotWidth"
            :height="HEIGHT"
          />
        </clipPath>
        <g
          v-for="tick in ticks"
          :key="tick"
        >
          <line
            class="grid"
            :x1="MARGIN.left"
            :x2="right"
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
        <g :clip-path="`url(#${clipId})`">
          <g :transform="`translate(${-shift} 0)`">
            <g
              v-for="time in timeLabels"
              :key="time"
            >
              <line
                class="grid"
                :x1="x(time)"
                :x2="x(time)"
                :y1="MARGIN.top"
                :y2="bottom"
              />
              <text
                :x="x(time)"
                :y="HEIGHT - 6"
                text-anchor="middle"
              >
                {{ clock.format(time) }}
              </text>
            </g>
            <template v-if="dots">
              <circle
                v-for="point in points"
                :key="`${point.time} ${point.name} ${point.label}`"
                :style="{ fill: dataColor(point.slot).color }"
                :cx="x(point.time)"
                :cy="y(point.value)"
                r="5"
              />
            </template>
            <g
              v-for="shape in lines"
              v-else
              :key="shape.name"
              :style="{ color: dataColor(shape.slot).color }"
            >
              <path
                :d="shape.area"
                fill="currentColor"
                fill-opacity="0.15"
              />
              <path
                class="line"
                :d="shape.line"
              />
            </g>
            <circle
              v-for="point in pointed"
              :key="point.name"
              class="pointed"
              :style="{ fill: dataColor(point.slot).color }"
              :cx="x(point.time)"
              :cy="y(point.value)"
              :r="dots ? 7 : 4"
            />
          </g>
        </g>
      </svg>
      <div
        v-if="pointed[0]"
        class="tip text-body-small border rounded pa-2"
        :style="tooltipStyle"
      >
        <div class="text-medium-emphasis">{{ clock.format(pointed[0].time) }}</div>
        <div
          v-for="point in pointed"
          :key="point.name"
          class="text-no-wrap"
        >
          <span
            :class="dots ? 'dot-key' : 'line-key'"
            :style="{ background: dataColor(point.slot).color }"
          /><strong>{{ format(point.value) }}</strong>
          <span class="text-medium-emphasis ms-2">
            {{ point.label ? `${point.name}: ${point.label}` : point.name }}
          </span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.plot {
  min-height: 220px;
}
text {
  fill: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
}
.grid {
  stroke: rgba(var(--v-border-color), var(--v-border-opacity));
}
.line {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linejoin: round;
}
.pointed {
  stroke: rgb(var(--v-theme-surface));
  stroke-width: 2;
}
.line-key,
.dot-key {
  display: inline-block;
  width: 0.9rem;
  height: 3px;
  margin-right: 0.4rem;
  border-radius: 2px;
  vertical-align: middle;
}
.dot-key {
  width: 0.6rem;
  height: 0.6rem;
  border-radius: 50%;
}
.tip {
  position: absolute;
  top: 0;
  z-index: 1;
  pointer-events: none;
  background: rgb(var(--v-theme-surface-light));
}
</style>
