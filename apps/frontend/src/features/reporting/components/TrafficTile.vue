<script setup lang="ts">
import { computed } from 'vue'
import ChartView from '@/features/app/components/charts/ChartView.vue'
import type { LiveSource } from '@/features/app/components/charts/liveSource'
import { sparkline } from '@/features/app/components/charts/presets/sparkline'
import { formatBitrate, formatBytes } from '@/lib/format'

/** The traffic in one direction: the rate now, its course, and what it adds up to. */
const props = defineProps<{
  label: string
  /** An `@mdi/js` path. */
  icon: string
  /** Bits per second. */
  rate: number
  max: number
  /** Bytes. */
  total: number
  /** Its course: the rates so far (see `talkerSource`). */
  source: LiveSource
}>()

/** Longer than measuring takes, so that the line always reaches the right edge. */
const DELAY = 5000
const config = computed(() => sparkline(props.source, { seconds: 60, delay: DELAY }))
</script>

<template>
  <section class="bg-surface-light rounded">
    <div class="px-3 pt-3">
      <h3 class="text-body-small font-weight-regular text-medium-emphasis mb-1">
        <v-icon
          :icon="icon"
          aria-hidden="true"
          class="me-1"
        />{{ label }}
      </h3>
      <p class="text-headline-small font-weight-semibold text-no-wrap mb-2">
        {{ formatBitrate(rate) }}
      </p>
    </div>
    <ChartView
      :label="label"
      :config="config"
      height="2.75rem"
    />
    <dl class="text-body-small px-3 pt-2 pb-3 mb-0">
      <div class="d-flex flex-wrap justify-space-between gc-2">
        <dt class="font-weight-regular text-medium-emphasis">
          {{ $t('reporting.traffic.top_talkers.host.maximum') }}
        </dt>
        <dd class="mb-0">{{ formatBitrate(max) }}</dd>
      </div>
      <div class="d-flex flex-wrap justify-space-between gc-2">
        <dt class="font-weight-regular text-medium-emphasis">
          {{ $t('reporting.traffic.top_talkers.host.total') }}
        </dt>
        <dd class="mb-0">{{ formatBytes(total) }}</dd>
      </div>
    </dl>
  </section>
</template>
