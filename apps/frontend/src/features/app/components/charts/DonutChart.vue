<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { useTheme } from 'vuetify'
import { usePreferredReducedMotion } from '@vueuse/core'
import {
  ArcElement,
  Chart,
  DoughnutController,
  Legend,
  Tooltip,
  type ChartConfiguration,
  type Plugin,
} from 'chart.js'
import { dataColor } from '@/features/app/dataColors'
import { formatNumber, formatPercent } from '@/lib/format'
import { sliceShares, type Slice } from './donut'

Chart.register(DoughnutController, ArcElement, Legend, Tooltip)

/**
 * A donut chart (Chart.js), as upstream's nvd3 pie charts: a slice per
 * value, in the data colours, each labelled with its share when it is wide
 * enough, the legend on the right; a click on the legend hides a slice. A
 * canvas is an image to a screen reader: `label` names it, and the page shows
 * its numbers as text too (e.g. a table).
 */
const props = defineProps<{ label: string; slices: readonly Slice[] }>()

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const theme = useTheme()
const motion = usePreferredReducedMotion()
let chart: Chart<'doughnut'> | null = null

/**
 * A theme colour as a CSS colour (Vuetify keeps them as hex strings): the
 * canvas cannot read the theme's variables.
 */
const color = (name: string): string => {
  const value = theme.current.value.colors[name]
  return typeof value === 'string' ? value : 'currentColor'
}
const fills = () => props.slices.map((_, i) => color(dataColor(i + 1).name))
const inks = () => props.slices.map((_, i) => color(`on-${dataColor(i + 1).name}`))

/** Each slice's share on it (Chart.js has no labels on slices). */
const shareLabels: Plugin<'doughnut'> = {
  id: 'shareLabels',
  afterDatasetsDraw(target) {
    const arcs = target.getDatasetMeta(0).data
    const values = props.slices.map(({ value }) => value)
    const shares = sliceShares(values, (i) => target.getDataVisibility(i))
    const ink = inks()
    const { ctx } = target
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `600 0.75rem ${getComputedStyle(target.canvas).fontFamily}`
    arcs.forEach((arc, i) => {
      const share = shares[i]
      if (share == null) return
      const { x, y } = arc.tooltipPosition(false)
      if (x == null || y == null) return
      ctx.fillStyle = ink[i] ?? 'black'
      ctx.fillText(formatPercent(share), x, y)
    })
    ctx.restore()
  },
}

function config(): ChartConfiguration<'doughnut'> {
  const text = color('on-surface')
  const family = canvas.value ? getComputedStyle(canvas.value).fontFamily : undefined
  return {
    type: 'doughnut',
    data: {
      labels: props.slices.map(({ label }) => label),
      datasets: [
        {
          data: props.slices.map(({ value }) => value),
          backgroundColor: fills(),
          borderColor: color('surface'),
        },
      ],
    },
    options: {
      // As upstream's: a third of the radius is the hole, the legend beside it.
      cutout: '35%',
      aspectRatio: 1.5,
      animation: motion.value === 'reduce' ? false : { duration: 350 },
      font: { family },
      plugins: {
        legend: { position: 'right', labels: { color: text, font: { family } } },
        tooltip: {
          callbacks: {
            label: ({ label, parsed }) => `${label}: ${formatNumber(parsed ?? 0)}`,
          },
        },
      },
    },
    plugins: [shareLabels],
  }
}

onMounted(() => {
  if (canvas.value) chart = new Chart(canvas.value, config())
})
onBeforeUnmount(() => {
  chart?.destroy()
  chart = null
})

/**
 * Shows again the slices hidden in the legend, but those whose labels are
 * still there: Chart.js keeps them hidden by position, which new labels
 * would give to other slices.
 */
function keepHidden(current: Chart<'doughnut'>, labels: readonly unknown[]) {
  const hidden = new Set(current.data.labels?.filter((_, i) => !current.getDataVisibility(i)))
  current.data.labels?.forEach((_, i) => {
    if (!current.getDataVisibility(i)) current.toggleDataVisibility(i)
  })
  labels.forEach((label, i) => {
    if (hidden.has(label)) current.toggleDataVisibility(i)
  })
}

// New numbers move the slices; a new theme only recolours them.
watch(
  () => props.slices,
  () => {
    if (!chart) return
    const { data } = config()
    keepHidden(chart, data.labels ?? [])
    chart.data.labels = data.labels
    chart.data.datasets[0]!.data = data.datasets[0]!.data
    chart.data.datasets[0]!.backgroundColor = data.datasets[0]!.backgroundColor
    chart.update()
  }
)
watch(
  () => theme.current.value,
  () => {
    if (!chart) return
    const next = config()
    chart.data.datasets[0]!.backgroundColor = next.data.datasets[0]!.backgroundColor
    chart.data.datasets[0]!.borderColor = next.data.datasets[0]!.borderColor
    chart.options.plugins!.legend!.labels!.color = color('on-surface')
    chart.update('none')
  }
)
</script>

<template>
  <!-- Chart.js sizes the canvas to its parent, which must hold it alone and be positioned. -->
  <div class="position-relative">
    <canvas
      ref="canvas"
      role="img"
      :aria-label="label"
    />
  </div>
</template>
