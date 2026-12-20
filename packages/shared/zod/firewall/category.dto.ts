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
