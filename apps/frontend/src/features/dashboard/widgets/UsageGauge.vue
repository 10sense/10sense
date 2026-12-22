<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { formatPercent } from '@/lib/format'
import ChartView from '@/features/app/components/charts/ChartView.vue'
import { gauge, type GaugePart } from '@/features/app/components/charts/presets/gauge'

/**
 * Upstream's gauge widgets (BaseGaugeWidget): a half donut of what is in use,
 * the rest empty, with the share and the amounts of the first part. Upstream
 * writes these into the hollow; here they go under it, covering no part of
 * the chart.
 */
const props = defineProps<{
  /** What it measures, for screen readers and the tooltip. */
  label: string
  /** What is in use, in colour slots; upstream's "used" first. */
  parts: Omit<GaugePart, 'slot'>[]
  total: number
  /** An amount written out. */
  format: (value: number) => string
  /** The share to show, 0 to 1, when the firewall works it out; else the first part's. */
  share?: number
}>()

const { t } = useTranslation()

/** Upstream writes the share with two decimals: a few states of many are not 0%. */
const DIGITS = 2

/** Upstream's colours: orange for what is used, green for a cache (ZFS's ARC). */
const SLOTS = [2, 6]

const config = computed(() => {
  const inUse = props.parts.reduce((sum, part) => sum + part.value, 0)
  const parts: GaugePart[] = [
    ...props.parts.map((part, i) => ({ ...part, slot: SLOTS[i] ?? i + 1 })),
    { label: t('dashboard.gauge.free'), value: Math.max(0, props.total - inUse), slot: null },
  ]
  return gauge(props.label, parts, props.format)
})
const used = computed(() => props.parts[0]?.value ?? 0)
const share = computed(() => props.share ?? (props.total > 0 ? used.value / props.total : 0))
</script>

<template>
  <div>
    <ChartView
      :label="label"
      :config="config"
      height="8rem"
    />
    <div class="text-center">
      <div class="text-title-large">{{ formatPercent(share, DIGITS) }}</div>
      <div class="text-body-small text-medium-emphasis">
        {{ $t('dashboard.gauge.amount', { used: format(used), total: format(total) }) }}
      </div>
    </div>
  </div>
</template>
