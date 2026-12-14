import type { ModelField } from '@/lib/modelForm'

/**
 * Fields under one heading of a long form, as upstream's form XML groups them
 * with `header` entries. The caller names the group by `id`.
 */
export interface FieldGroup {
  id: string
  fields: readonly ModelField[]
  /** Starts a card of its own, with the groups after it until the next such group. */
  card?: boolean
}
