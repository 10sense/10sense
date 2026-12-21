import { markRaw } from 'vue'

/** What a row's value in one dimension must be: `{ dimension: 'in', '>': 0 }`. */
export type RowCondition = { dimension: string } & Partial<
  Record<'=' | '!=' | '>' | '>=' | '<' | '<=', unknown>
>

const tests = {
  '=': (a: unknown, b: unknown) => a === b,
  '!=': (a: unknown, b: unknown) => a !== b,
  '>': (a: unknown, b: unknown) => Number(a) > Number(b),
  '>=': (a: unknown, b: unknown) => Number(a) >= Number(b),
  '<': (a: unknown, b: unknown) => Number(a) < Number(b),
  '<=': (a: unknown, b: unknown) => Number(a) <= Number(b),
} as const

/** Whether a row meets every condition. */
export const matchesRow = (row: Record<string, unknown>, where: readonly RowCondition[] = []) =>
  where.every(({ dimension, ...condition }) =>
    Object.entries(condition).every(([op, expected]) =>
      tests[op as keyof typeof tests](row[dimension], expected)
    )
  )

/** A line, or kind of dots, of a live chart: the rows that are its, and the value they have. */
export interface LiveLine {
  name: string
  /** Colour slot (see `dataColor`): it stays with the line whatever else is shown. */
  colorSlot: number
  /** The dimension it is drawn at. */
  value: string
  /** Which rows are its; all of them without. */
  where?: RowCondition[]
  /** A dimension that names each dot in the tooltip (a host's address). */
  label?: string
  /** Writes out its values in the tooltip. */
  format: (value: number) => string
}

/** What a live chart draws: rows as measured, with `time` in milliseconds, and its lines. */
export interface LiveSource {
  dimensions: string[]
  /** Oldest first. Not reactive: new rows replace them. */
  rows: readonly object[]
  lines: LiveLine[]
}

/** The rows of the measurements of a store, and the lines in them: what its adapter makes. */
export const liveSource = (
  dimensions: string[],
  rows: readonly object[],
  lines: LiveLine[]
): LiveSource => ({ dimensions, rows: markRaw([...rows]), lines })
