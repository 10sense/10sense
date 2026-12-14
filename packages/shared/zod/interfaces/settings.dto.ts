import { z } from 'zod'

const duid = z.string().optional().catch(undefined)

/**
 * interfaces/settings/get: besides the model, the DUIDs the form offers to
 * insert (`interface settings gen_duid`): the one in use and a new one of each
 * type. `default` is a mask, not a DUID, and is left out.
 */
export const InterfaceSettingsSchema = z.looseObject({
  duids: z.looseObject({ current: duid, llt: duid, ll: duid, uuid: duid, en: duid }).catch({}),
})
export type Duids = Pick<
  z.infer<typeof InterfaceSettingsSchema>['duids'],
  'current' | 'llt' | 'll' | 'uuid' | 'en'
>
