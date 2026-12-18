import type { ParseKeys } from 'i18next'
import { postJson } from '@/lib/api'
import { actionSlice, type ActionSlice, type ApplySlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { ToggleResultSchema } from '@shared/zod/services/ids.dto'

type TogglePath =
  | '/ids/settings/toggle_user_rule/{uuid}/{enabled}'
  | '/ids/settings/toggle_policy/{uuid}/{enabled}'
  | '/ids/settings/toggle_policy_rule/{uuid}/{enabled}'

/**
 * Turns a record on or off from its list, as upstream's row toggle (`toggleBase`,
 * "failed" when the record is gone); then `reload`, with `apply` marked.
 */
export function recordToggle(options: {
  path: TogglePath
  /** "Could not enable {name}." */
  enable: ParseKeys
  disable: ParseKeys
  /** The source the toggle leaves to apply. */
  apply: ApplySlice
  reload(): Promise<unknown>
}): ActionSlice<[id: string, enabled: boolean, name: string]> {
  return actionSlice<[id: string, enabled: boolean, name: string]>({
    apply: options.apply,
    failed: (_, enabled, name) => msg(enabled ? options.enable : options.disable, { name }),
    async run(uuid, enabled) {
      const response = await postJson(options.path, {}, { uuid, enabled: enabled ? '1' : '0' })
      if (ToggleResultSchema.parse(response).result === 'failed') return []
      await options.reload()
    },
  })
}
