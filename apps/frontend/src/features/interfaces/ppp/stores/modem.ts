import { defineStore } from 'pinia'
import { PppModemSchema } from '@shared/zod/interfaces/ppp.dto'
import type { ModelValue, ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { modemModel } from '../models'
import { pppEditor, wireOf } from './pppEditor'

const fields = schemaFields(modemModel)

/** The form of a modem: a link of type PPP (the plugin's `get_modem`, `add_modem`, ...). */
export const useModemStore = defineStore('interfaces/ppp/modem', () => ({
  editor: pppEditor({
    key: 'modem',
    suffix: '_modem',
    parse(answer) {
      const { modem, ports } = PppModemSchema.parse(answer)
      return { record: modem, ports }
    },
    fields,
    option: 'port',
    wire: wireModem,
    name: 'phone',
  }),
}))

/** A modem's form: every field is its own. */
export function wireModem(form: ModelValues): Record<string, ModelValue> {
  return wireOf(fields, form)
}
