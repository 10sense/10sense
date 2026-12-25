import { z } from 'zod'
import type { Message } from '@shared/i18n/message'
import { actionSlice } from './action'
import type { ApplySlice } from './apply'

/** The answer of a `toggle_*`: `failed` when the record is gone. */
const ToggleResultSchema = z.looseObject({ result: z.string() })

export interface ToggleOptions {
  /** The apply the change waits for; without it, the change is live at once. */
  apply?: ApplySlice
  /** Posts `toggle_*` for the record and returns the raw response. */
  post(uuid: string, enabled: boolean): Promise<unknown>
  /** The sentences for a failure, which may name the record. */
  failed: { enable(name: string): Message; disable(name: string): Message }
  /** After the change: the list again (`recordSlices`' `reload`). */
  reload(): Promise<unknown>
}

/**
 * Turns a model record on or off from its list, as upstream's row toggle
 * (`toggle_*`). Call it inside a store's setup, beside `recordSlices`.
 */
export function toggleSlice(options: ToggleOptions) {
  return actionSlice<[id: string, enabled: boolean, name: string]>({
    apply: options.apply,
    failed: (_, enabled, name) =>
      enabled ? options.failed.enable(name) : options.failed.disable(name),
    key: (id) => id,
    async run(uuid, enabled) {
      const response = await options.post(uuid, enabled)
      if (ToggleResultSchema.parse(response).result === 'failed') return []
      await options.reload()
    },
  })
}
