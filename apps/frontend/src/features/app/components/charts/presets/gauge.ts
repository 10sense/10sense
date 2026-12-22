import { markRaw } from 'vue'
import type { ChartConfig } from '../chartjs'

/** A part of what a gauge measures: in a colour slot, or the empty rest (`slot: null`). */
export interface GaugePart {
  label: string
  value: number
  slot: number | null
}

/**
 * A half donut that fills from the left, as upstream's dashboard gauges
 * (BaseGaugeWidget): the parts in use in their colours, then the empty rest.
 * What it reads goes under it, outside the canvas (see `UsageGauge`).
 */
export function gauge(
  name: string,
  parts: GaugePart[],
  format: (value: number) => string
): ChartConfig {
  return {
    type: 'doughnut',
    data: {
      labels: parts.map(({ label }) => label),
      datasets: [
        {
          id: 'value',
          label: name,
          colorSlots: parts.map(({ slot }) => slot),
          data: markRaw(parts.map(({ value }) => value)),
          describe: (index) => format(parts[index]?.value ?? 0),
        },
      ],
    },
    options: {
      rotation: 270,
      circumference: 180,
      cutout: '60%',
      plugins: { legend: { display: false } },
    },
  }
}
