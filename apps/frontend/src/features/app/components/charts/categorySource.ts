import { markRaw } from 'vue'

/** One category and its count; `note` is written out instead of the value. */
export interface CategoryRow {
  label: string
  value: number
  note?: string
}

/** What a pie or a ranking draws: a dataset of categories, largest first, as one series. */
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
  dataset: { dimensions: ['label', 'value', 'note'], source: markRaw([...rows]) },
  name,
  format,
})

/** Whether there is anything to draw. */
export const isEmptyCategories = ({ dataset }: CategorySource) => dataset.source.length === 0

/** Its note, or else its value written out. */
export const categoryText = ({ dataset, format }: CategorySource, index: number) => {
  const row = dataset.source[index]
  return row ? (row.note ?? format(row.value)) : ''
}
