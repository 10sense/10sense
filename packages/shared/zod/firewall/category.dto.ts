import { z } from 'zod'

// Firewall categories (CategoryController::searchItem): model values as
// strings; `color` six hex digits without `#`, or empty.

const listed = z.string().catch('')

export const CategorySearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      name: listed,
      auto: listed,
      color: listed,
    })
  ),
})
export type CategorySearchRow = z.infer<typeof CategorySearchSchema>['rows'][number]

/**
 * `list_categories` of the controllers whose records have categories (aliases,
 * rules): every category, with the number of records in it.
 */
export const CategoryUsageSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      name: z.string(),
      color: z.string().catch(''),
      used: z.number().catch(0),
    })
  ),
})
