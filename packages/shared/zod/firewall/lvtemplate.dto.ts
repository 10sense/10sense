import { z } from 'zod'

// Live View filter templates (LvtemplateController::searchItem): `filters` is
// the filters' texts separated by commas (`src~10.0.0,action=block`), `or` is
// `1` when an entry needs to pass only one of them.

const listed = z.string().catch('')

export const LvtemplateSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      name: listed,
      filters: listed,
      or: listed,
    })
  ),
})
export type LvtemplateSearchRow = z.infer<typeof LvtemplateSearchSchema>['rows'][number]
