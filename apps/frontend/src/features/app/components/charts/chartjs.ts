import {
  ArcElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  ScatterController,
  TimeScale,
  Tooltip,
  type ChartData,
  type ChartDataset,
  type ChartOptions,
  type Plugin,
  type UpdateMode,
} from 'chart.js'
import 'chartjs-adapter-date-fns'
import ChartDataLabels from 'chartjs-plugin-datalabels'
import streaming from '@robloche/chartjs-plugin-streaming'

/**
 * The parts of Chart.js the app draws with, and nothing else: only what is
 * registered here is in the bundle. Imported by `ChartView` alone, so that
 * Chart.js loads with the first page that has a chart.
 *
 * The `realtime` scale (chartjs-plugin-streaming) scrolls the live charts with
 * the clock; value labels (chartjs-plugin-datalabels) are off unless a preset
 * turns them on.
 */
/** The labels a chart had when last drawn. */
const drawnLabels = new WeakMap<Chart, unknown[]>()

/**
 * Slices hidden in a legend stay hidden by their label, not their place:
 * Chart.js keeps them by index, and new data may have other categories.
 */
export const hiddenByLabel: Plugin = {
  id: 'hiddenByLabel',
  beforeUpdate(chart) {
    const labels = chart.data.labels ?? []
    const before = drawnLabels.get(chart)
    drawnLabels.set(chart, [...labels])
    if (!before || before.every((label, i) => label === labels[i])) return
    const hidden = new Set(before.filter((_, i) => !chart.getDataVisibility(i)))
    for (let i = 0; i < Math.max(before.length, labels.length); i++) {
      const visible = !(i < labels.length && hidden.has(labels[i]))
      if (chart.getDataVisibility(i) !== visible) chart.toggleDataVisibility(i)
    }
  },
}

Chart.register(
  hiddenByLabel,
  LineController,
  DoughnutController,
  ScatterController,
  LineElement,
  PointElement,
  ArcElement,
  LinearScale,
  CategoryScale,
  TimeScale,
  Filler,
  Tooltip,
  Legend,
  ChartDataLabels,
  ...streaming
)
Chart.defaults.font.family =
  getComputedStyle(document.body).fontFamily || Chart.defaults.font.family
Chart.defaults.font.size = 12
Chart.defaults.set('plugins.datalabels', { display: false })

/** The kinds of chart registered. */
export type ChartKind = 'line' | 'doughnut' | 'scatter'

/** What a placeholder pictures: bars too, which are not drawn with Chart.js (`BarChart`). */
export type PlotKind = ChartKind | 'bar'

/** What a dataset carries for `ChartView`, besides what Chart.js reads. */
export interface Painted {
  /** Keeps a dataset (and whether it is hidden) the same across updates. */
  id?: string
  /** Colour slot (see `dataColor`) that `ChartView` paints it in. */
  colorSlot?: number
  /** A slot per value: the slices of a donut; null for the empty part of a gauge. */
  colorSlots?: (number | null)[]
  /** Of the area under a line, or of a dot. */
  areaOpacity?: number
  /** The value at an index written out, for the tooltip; it may not be the one drawn. */
  describe?: (index: number) => string
  /** Whose the value at an index is, for the tooltip; the dataset's label by default. */
  itemName?: (index: number) => string
}

export type ChartSet = ChartDataset<ChartKind, unknown[]> & Painted

/**
 * What a preset builds and `ChartFrame` shows: a Chart.js configuration of
 * the registered parts, without colours (see `frameConfig`).
 */
export interface ChartConfig {
  type: ChartKind
  data: Omit<ChartData<ChartKind, unknown[], string>, 'datasets'> & { datasets: ChartSet[] }
  options: ChartOptions<ChartKind>
  /** `'quiet'` for live charts: new values come in without stopping the scroll. */
  updateMode?: UpdateMode
}
