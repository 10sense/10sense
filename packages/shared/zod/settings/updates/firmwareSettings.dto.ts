import { z } from 'zod'

// OPNsense\Core\Api\FirmwareController: `get`, `get_options` and `set`.

/**
 * `get`. The model also holds `plugins`: it is left out on purpose (`set` drops
 * it anyway). `reboot` and `aux` are "0" or "1". `subscription` is a secret.
 */
export const FirmwareSettingsSchema = z.object({
  firmware: z.object({
    mirror: z.string(),
    flavour: z.string(),
    type: z.string(),
    subscription: z.string(),
    reboot: z.string(),
    aux: z.string(),
  }),
})
export type FirmwareSettings = z.infer<typeof FirmwareSettingsSchema>['firmware']

/** `{ value: label }`; PHP encodes an empty map as `[]`. */
const Choices = z.preprocess(
  (value) => (Array.isArray(value) ? { ...value } : value),
  z.record(z.string(), z.string())
)

/**
 * `get_options`: what the repository definitions of the firewall offer. The
 * `*_has_subscription` lists that come with it are not used.
 */
export const FirmwareOptionsSchema = z.object({
  families: Choices,
  flavours: Choices,
  mirrors: Choices,
})

/**
 * `set` answers `status` ("ok" or "failure") and, for a failure, `status_msg`:
 * a list of sentences without field names (an entry can itself be a list when a
 * field fails several rules). A GET answers `status` "failure" alone.
 */
export const FirmwareSetSchema = z.object({
  status: z.string(),
  status_msg: z.union([z.string(), z.array(z.union([z.string(), z.array(z.string())]))]).optional(),
})
