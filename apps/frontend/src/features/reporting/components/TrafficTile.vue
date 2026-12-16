<script setup lang="ts">
import LiveSparkline from '@/features/app/components/charts/LiveSparkline.vue'
import type { LiveSeries } from '@/features/app/components/charts/chart'
import { formatBitrate, formatBytes } from '@/lib/format'

/** The traffic in one direction: the rate now, its course, and what it adds up to. */
defineProps<{
  label: string
  /** An `@mdi/js` path. */
  icon: string
  /** Bits per second. */
  rate: number
  max: number
  /** Bytes. */
  total: number
  points: LiveSeries['points']
  /** Of the line (see `dataColor`). */
  colorSlot: number
}>()

/** Longer than measuring takes, so that the line always reaches the right edge. */
const DELAY = 5000
</script>

<template>
  <section class="tile rounded">
    <div class="px-3 pt-3">
      <h3 class="text-body-small font-weight-regular text-medium-emphasis mb-1">
        <v-icon
          :icon="icon"
          aria-hidden="true"
          class="me-1"
        />{{ label }}
      </h3>
      <p class="text-headline-small font-weight-semibold lh-sm text-no-wrap mb-2">
        {{ formatBitrate(rate) }}
      </p>
    </div>
    <LiveSparkline
      :points="points"
      :color-slot="colorSlot"
      :format="formatBitrate"
      :seconds="60"
      :delay="DELAY"
    />
    <dl class="text-body-small px-3 pt-2 pb-3 mb-0">
      <div class="detail">
        <dt class="font-weight-regular text-medium-emphasis">
          {{ $t('reporting.traffic.top_talkers.host.maximum') }}
        </dt>
        <dd class="mb-0">{{ formatBitrate(max) }}</dd>
      </div>
      <div class="detail">
        <dt class="font-weight-regular text-medium-emphasis">
          {{ $t('reporting.traffic.top_talkers.host.total') }}
        </dt>
        <dd class="mb-0">{{ formatBytes(total) }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.tile {
  background: rgb(var(--v-theme-surface-light));
}
.detail {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  column-gap: 0.5rem;
}
</style>
