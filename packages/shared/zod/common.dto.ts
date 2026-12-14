import { z } from 'zod'

// Shapes shared by the model-backed (ApiMutableModelControllerBase) endpoints.

/** A PHP array with string keys, which is a JSON array when it is empty. */
export function phpRecord<T extends z.ZodType>(value: T) {
  return z.preprocess(
    (input) => (Array.isArray(input) ? { ...input } : input),
    z.record(z.string(), value)
  )
}

/**
 * How an option field reads back: `{ key: { value: label, selected: 0|1 } }`.
 * PHP encodes an array with the keys 0..n, or with none, as a JSON array: a
 * field without options reads back as `[]`.
 */
export const OptionListSchema = phpRecord(
  z.looseObject({
    value: z.string(),
    selected: z.union([z.literal(0), z.literal(1), z.boolean()]),
  })
)
export type OptionList = z.infer<typeof OptionListSchema>

/** Result of set/add/del: HTTP 200 even when validation fails. */
export const SaveResultSchema = z.looseObject({
  result: z.string(),
  /** `{ "<model.path>": "message" }` */
  validations: z.record(z.string(), z.union([z.string(), z.array(z.string())])).optional(),
})
export type SaveResult = z.infer<typeof SaveResultSchema>

/** One selectable option, normalized from an OptionList. */
export interface Option {
  value: string
  label: string
}

export function optionsOf(list: OptionList): Option[] {
  return Object.entries(list).map(([value, o]) => ({ value, label: o.value }))
}

/** The selected keys of an option field that allows several; [] when there are none. */
export function selectedListOf(list: OptionList): string[] {
  return (
    Object.entries(list)
      .filter(([, o]) => o.selected === 1 || o.selected === true)
      .map(([value]) => value)
      // The "None" entry of an optional field.
      .filter((value) => value !== '')
  )
}

/** The selected keys of an option field, as the API expects them on write. */
export function selectedOf(list: OptionList): string {
  return selectedListOf(list).join(',')
}

/** Validation messages keyed by field, with the model path prefix removed. */
export function fieldErrors(result: SaveResult, prefix: string): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const [path, message] of Object.entries(result.validations ?? {})) {
    const field = path.startsWith(`${prefix}.`) ? path.slice(prefix.length + 1) : path
    errors[field] = Array.isArray(message) ? message.join(' ') : message
  }
  return errors
}

/** Result of service/reconfigure style actions. */
/**
 * What an `upload_*` CSV import saved (ApiMutableModelControllerBase::importCsv),
 * and why the other rows were not: `sequence` counts the rows from 0.
 */
export const CsvImportResultSchema = z.looseObject({
  inserted: z.number().catch(0),
  updated: z.number().catch(0),
  validations: z
    .array(
      z.looseObject({
        sequence: z.union([z.number(), z.string()]).catch(0),
        message: z.string(),
      })
    )
    .catch([]),
})

export const StatusResultSchema = z.looseObject({ status: z.string() })
export type StatusResult = z.infer<typeof StatusResultSchema>

/**
 * Split a rejected save into field messages and a general error. `error` is
 * `fallback` only when there are no field messages to show instead.
 */
export function rejection<E>(
  result: SaveResult,
  prefix: string,
  fallback: E
): { validations: Record<string, string>; error: E | null } {
  const validations = fieldErrors(result, prefix)
  return { validations, error: Object.keys(validations).length ? null : fallback }
}
