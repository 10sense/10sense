<script setup lang="ts">
import { FontAwesomeIcon, type FontAwesomeIconProps } from '@fortawesome/vue-fontawesome'
import LiveSparkline from '@/features/app/components/charts/LiveSparkline.vue'
import type { LiveSeries } from '@/features/app/components/charts/chart'
import { formatBitrate, formatBytes } from '@/lib/format'

/** The traffic in one direction: the rate now, its course, and what it adds up to. */
defineProps<{
  label: string
  icon: FontAwesomeIconProps['icon']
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
      <h3 class="small fw-normal text-body-secondary mb-1">
        <FontAwesomeIcon
          :icon="icon"
          aria-hidden="true"
          class="me-1"
        />{{ label }}
      </h3>
      <p class="fs-4 fw-semibold lh-sm text-nowrap mb-2">{{ formatBitrate(rate) }}</p>
    </div>
    <LiveSparkline
      :points="points"
      :color-slot="colorSlot"
      :format="formatBitrate"
      :seconds="60"
      :delay="DELAY"
    />
    <dl class="small px-3 pt-2 pb-3 mb-0">
      <div class="detail">
        <dt class="fw-normal text-body-secondary">
          {{ $t('reporting.traffic.top_talkers.host.maximum') }}
        </dt>
        <dd class="mb-0">{{ formatBitrate(max) }}</dd>
      </div>
      <div class="detail">
        <dt class="fw-normal text-body-secondary">
          {{ $t('reporting.traffic.top_talkers.host.total') }}
        </dt>
        <dd class="mb-0">{{ formatBytes(total) }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.tile {
  background: var(--bs-tertiary-bg);
}
.detail {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  column-gap: 0.5rem;
}
</style>
