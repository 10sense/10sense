<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRafFn } from '@vueuse/core'
import { i18next } from '@shared/i18n'
import { dataColor } from '@/features/app/dataColors'
import type { LiveSeries } from './chart'

/** A small `LiveChart` of one line, without axes; hovering shows a value. */
const props = defineProps<{
  points: LiveSeries['points']
  /** Colour slot (see `dataColor`). */
  colorSlot: number
  format: (value: number) => string
  /** How much time it shows. */
  seconds: number
  /** How far it runs behind (ms), so that the next values are there before they scroll in. */
  delay: number
}>()

/** In the units of the view box; the line must not be cut off at the top. */
const TOP = 6

const now = ref(Date.now())
useRafFn(() => (now.value = Date.now()), { fpsLimit: 30 })

/** The time at the right edge, and the one the drawing is made for. */
const edge = computed(() => now.value - props.delay)
const anchor = computed(() => Math.floor(edge.value / 1000) * 1000)

// Drawn anew once per second; in between, the drawing only shifts to the left.
const x = (time: number) => 100 - (anchor.value - time) / (props.seconds * 10)
const shift = computed(() => (edge.value - anchor.value) / (props.seconds * 10))

/** Those in view, the one before them, and those about to scroll in. */
const drawn = computed(() => {
  const first = props.points.findIndex(({ time }) => x(time) >= 0)
  return first < 0 ? [] : props.points.slice(Math.max(0, first - 1))
})
const peak = computed(() => drawn.value.reduce((top, { value }) => Math.max(top, value), 1))
const y = (value: number) => 100 - (value / peak.value) * (100 - TOP)

const line = computed(() =>
  drawn.value
    .map(({ time, value }, i) => `${i ? 'L' : 'M'}${x(time).toFixed(2)},${y(value).toFixed(2)}`)
    .join('')
)
const area = computed(() => {
  const [from, to] = [drawn.value[0]?.time ?? 0, drawn.value[drawn.value.length - 1]?.time ?? 0]
  return line.value && `${line.value}L${x(to).toFixed(2)},100L${x(from).toFixed(2)},100Z`
})

const pointer = ref<number | null>(null)
function onPointer(event: PointerEvent) {
  const { left, width } = (event.currentTarget as HTMLElement).getBoundingClientRect()
  pointer.value = ((event.clientX - left) / width) * 100
}
/** The point nearest to the pointer. */
const pointed = computed(() => {
  const at = pointer.value
  if (at === null) return undefined
  const left = ({ time }: { time: number }) => x(time) - shift.value
  const far = (point: { time: number }) => Math.abs(left(point) - at)
  const nearest = drawn.value
    .filter((point) => left(point) >= 0 && left(point) <= 100)
    .reduce<
      LiveSeries['points'][number] | undefined
    >((best, point) => (best && far(best) <= far(point) ? best : point), undefined)
  return nearest && { ...nearest, left: left(nearest), top: y(nearest.value) }
})

const clock = new Intl.DateTimeFormat(i18next.language, { timeStyle: 'medium' })
</script>

<template>
  <div
    class="sparkline"
    :style="{ color: dataColor(colorSlot).color }"
    @pointermove="onPointer"
    @pointerleave="pointer = null"
  >
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <g :transform="`translate(${-shift} 0)`">
        <path
          :d="area"
          fill="currentColor"
          fill-opacity="0.15"
        />
        <path
          class="line"
          :d="line"
        />
      </g>
    </svg>
    <template v-if="pointed">
      <span
        class="dot"
        :style="{ left: `${pointed.left}%`, top: `${pointed.top}%` }"
      />
      <div
        class="tip text-body-small border rounded px-2 py-1"
        :class="pointed.left > 50 ? 'left-0' : 'right-0'"
      >
        <div class="font-weight-semibold">{{ format(pointed.value) }}</div>
        <div class="text-medium-emphasis">{{ clock.format(pointed.time) }}</div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.sparkline {
  position: relative;
  height: 2.75rem;
}
svg {
  display: block;
  overflow: hidden;
  width: 100%;
  height: 100%;
}
.line {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.dot {
  position: absolute;
  width: 0.6rem;
  height: 0.6rem;
  border: 2px solid rgb(var(--v-theme-surface-light));
  border-radius: 50%;
  background: currentColor;
  transform: translate(-50%, -50%);
  pointer-events: none;
}
/* Above the line, so that it does not cover it. */
.tip {
  position: absolute;
  bottom: 100%;
  z-index: 1;
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  white-space: nowrap;
  pointer-events: none;
}
</style>
