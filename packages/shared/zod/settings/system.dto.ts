import { z } from 'zod'
import { OptionListSchema } from '../common.dto'

// GET /tensense/settings/get of the os-10sense plugin. It is not part of the
// core API, so the OpenAPI spec does not have it.

/** How a setting is edited: `flag` is a checkbox, `multi` allows several choices. */
export type SettingKind = 'text' | 'flag' | 'select' | 'multi'

/** The whole answer: `settings.<page>.<tab>.<field>`, only what the user may access. */
export const SystemSettingsSchema = z.object({
  settings: z.record(z.string(), z.record(z.string(), z.record(z.string(), z.unknown()))),
})

/** One tab of the answer. `optional` fields need a privilege the rest of the tab doesn't. */
export function systemTabSchema(fields: Record<string, SettingKind>, optional: string[] = []) {
  return z.object(
    Object.fromEntries(
      Object.entries(fields).map(([name, kind]) => {
        const value = kind === 'text' || kind === 'flag' ? z.string() : OptionListSchema
        return [name, optional.includes(name) ? value.optional() : value]
      })
    )
  )
}
