import { markRaw } from 'vue'
import { formatPercent } from '@/lib/format'
import type { ChartConfig } from '../chartjs'
import type { CategorySource } from '../categorySource'

/** Slices thinner than this have no label, as upstream's (nvd3 `labelThreshold`). */
const LABEL_THRESHOLD = 0.05

/**
 * A donut, as upstream's pie charts: a slice per category in the data colours
 * (the theme's palette, in slot order), each labelled with its share when it
 * is wide enough, the legend on the right; a click on it hides a slice.
 */
export function pie(source: CategorySource): ChartConfig {
  const rows = source.dataset.source
  return {
    type: 'doughnut',
    data: {
      labels: rows.map(({ label }) => label),
      datasets: [
        {
          id: 'value',
          label: source.name,
          colorSlots: rows.map((_, i) => i + 1),
          data: markRaw(rows.map(({ value }) => value)),
          describe: (index) => source.format(rows[index]?.value ?? 0),
        },
      ],
    },
    options: {
      // As upstream's: a third of the radius is the hole.
      cutout: '35%',
      plugins: {
        legend: { position: 'right' },
        datalabels: {
          // In the colour of text on the slice (`paint`).
          display: true,
          font: { weight: 600 },
          formatter: (value: number, { chart }) => {
            const shown = (chart.data.datasets[0]?.data ?? []) as number[]
            const total = shown.reduce(
              (sum, one, i) => (chart.getDataVisibility(i) ? sum + one : sum),
              0
            )
            const share = total > 0 ? value / total : 0
            return share >= LABEL_THRESHOLD ? formatPercent(share) : ''
          },
        },
      },
    },
  }
}
