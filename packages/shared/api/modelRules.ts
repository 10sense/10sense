// What the firewall validates in a model's fields, as `api/rules.mjs` generates it
// from the OpenAPI spec (`x-opnsense-*` of the write schemas). The frontend checks
// a form with it before posting (features/app/validation); the firewall stays
// authoritative.

/** Upstream's constraints between the fields of one record; `field(s)` are keys of the same rules. */
export type Constraint =
  /** Not empty while `field` equals `check` ('' for: while `field` is empty). */
  | { type: 'SetIf'; field: string; check: string }
  /** Not empty while one of `fields` is not empty. */
  | { type: 'Depend'; fields: readonly string[] }
  /** Set while one of `fields` is set. */
  | { type: 'Set'; fields: readonly string[] }
  /** Empty or not, together with `fields`. */
  | { type: 'AllOrNone'; fields: readonly string[] }
  /** At most one of it and `fields` (with `required`, exactly one) is not empty. */
  | { type: 'SingleSelect'; fields: readonly string[]; required: boolean }
  /** Compared as numbers with `field` (`lt`, `lte`, `gt`, `gte`, `eq`, `neq`), when both are set. */
  | { type: 'ComparedTo'; field: string; operator: string }

export interface FieldRule {
  /** Upstream's field type, e.g. `NetworkField`; the checks of that type apply. */
  type?: string
  /** Not empty. */
  required?: true
  /** A JavaScript regex, converted from upstream's PHP mask. */
  mask?: { source: string; flags: string }
  min?: number
  max?: number
  /** The field type's settings, e.g. `{ IpAllowed: 'N' }`. */
  options?: Readonly<Record<string, string>>
  constraints?: readonly Constraint[]
}

/** By field key: a record's own (`hostname`), or a dotted path in settings (`general.port`). */
export type ModelRules = Readonly<Record<string, FieldRule>>

/**
 * The model's defaults by field key, as the firewall sends them (`1`, lists
 * joined by commas); a field without one starts empty. They are those of the
 * spec's release and only for telling what was customized.
 */
export type ModelDefaults = Readonly<Record<string, string>>
