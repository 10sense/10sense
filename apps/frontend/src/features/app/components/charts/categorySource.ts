import { markRaw } from 'vue'

/** One category and its count. */
export interface CategoryRow {
  label: string
  value: number
}

/** What a pie draws: a dataset of categories, largest first, as one series. */
export interface CategorySource {
  dataset: { dimensions: string[]; source: readonly CategoryRow[] }
  /** Of the series: what is counted. */
  name: string
  format: (value: number) => string
}

/** The categories of a store's counts: what its adapter makes of them. */
export const categorySource = (
  name: string,
  rows: readonly CategoryRow[],
  format: (value: number) => string
): CategorySource => ({
  dataset: { dimensions: ['label', 'value'], source: markRaw([...rows]) },
  name,
  format,
})

/** Whether there is anything to draw: a category. */
export const isEmptyCategories = ({ dataset }: CategorySource) => dataset.source.length === 0
