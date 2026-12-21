import { markRaw } from 'vue'
import type { ChartConfig } from '../chartjs'
import { categoryText, type CategorySource } from '../categorySource'

/** Of a bar and the space to the next. */
const ROW = 28

/** Of a name on the axis; the tooltip has it whole. */
const NAME_LENGTH = 24

/** The height of a ranking (px), so that each bar keeps its size. */
export const rankingHeight = ({ dataset }: CategorySource) =>
  Math.max(1, dataset.source.length) * ROW + 8

const shortened = (name: string) =>
  name.length > NAME_LENGTH ? `${name.slice(0, NAME_LENGTH - 1)}…` : name

/**
 * A ranking: a bar per category, the largest at the top, each with its value
 * (or note) after it. Long names are cut short; the tooltip has them whole.
 */
export function ranking(source: CategorySource): ChartConfig {
  const rows = source.dataset.source
  const describe = (index: number) => categoryText(source, index)
  return {
    type: 'bar',
    data: {
      labels: rows.map(({ label }) => label),
      datasets: [
        {
          id: 'value',
          label: source.name,
          colorSlot: 1,
          data: markRaw(rows.map(({ value }) => value)),
          maxBarThickness: 12,
          borderRadius: 4,
          borderSkipped: 'start',
          describe,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      // Room after the longest bar for what is written after it.
      layout: { padding: { right: 88 } },
      // The row pointed at: its bar may be short, far from the pointer.
      interaction: { mode: 'index', axis: 'y', intersect: false },
      plugins: {
        legend: { display: false },
        datalabels: {
          display: true,
          anchor: 'end',
          align: 'end',
          formatter: (_: unknown, { dataIndex }) => describe(dataIndex),
        },
      },
      scales: {
        x: { display: false, beginAtZero: true },
        y: {
          grid: { display: false },
          border: { display: false },
          ticks: { callback: (_, index) => shortened(rows[index]?.label ?? '') },
        },
      },
    },
  }
}
