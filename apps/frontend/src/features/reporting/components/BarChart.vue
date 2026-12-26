<script setup lang="ts">
import { computed, useId } from 'vue'
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import { useLoadState } from '@/features/app/composables/useLoadState'

/** One bar of a `BarChart`, largest first; `note` is shown instead of the value. */
export interface Bar {
  label: string
  value: number
  note?: string
}

/** A ranking: a list of bars, each with its value written out. */
const {
  title,
  bars,
  format,
  loading = false,
  // Not false when left out: the tab's state then.
  failed = undefined,
  denied = false,
} = defineProps<{
  title: string
  bars: Bar[]
  format: (value: number) => string
  /** Placeholder bars until there are bars, then the bars dimmed. */
  loading?: boolean
  /** The bars did not load: neither bars nor "no data". By default, whether the tab's load failed. */
  failed?: boolean
  /** The firewall refused the data: that in place of the bars. */
  denied?: boolean
}>()
/** A bar's label, when it is more than text. */
defineSlots<{ label?(props: { label: string }): unknown }>()

/** Of the placeholder bars, in per cent. */
const PLACEHOLDERS = [90, 70, 55, 40, 30]

const titleId = useId()
const state = useLoadState(
  () => loading,
  () => bars.length > 0,
  () => failed
)
const max = computed(() => Math.max(1, ...bars.map(({ value }) => value)))
/** A sliver for the smallest values, as on a chart, so that each row has a bar. */
const shown = (value: number) => Math.max(value, max.value / 100)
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
    <DeniedNotice v-if="denied" />
    <ol
      v-else-if="state === 'placeholder'"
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
          color="transparent"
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
      v-else-if="state !== 'failed'"
      class="list-none mb-0"
      :class="{ reloading: state === 'reloading' }"
    >
      <li
        v-for="({ label, value, note }, i) in bars"
        :key="i"
        class="mb-2"
      >
        <div class="d-flex justify-space-between ga-3 text-body-small">
          <span class="text-break"
            ><slot
              name="label"
              :label="label"
              >{{ label }}</slot
            ></span
          >
          <span class="text-no-wrap text-medium-emphasis">{{ note ?? format(value) }}</span>
        </div>
        <v-progress-linear
          :model-value="shown(value)"
          :max="max"
          color="data-1"
          bg-opacity="0"
          height="8"
          rounded-bar
          aria-hidden="true"
        />
      </li>
    </ol>
  </section>
</template>
