import { defineStore } from 'pinia'
import { PppLinkSchema } from '@shared/zod/interfaces/ppp.dto'
import type { ModelValue, ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { linkApplies, linkDefaults, linkModel, portFields } from '../models'
import { pppEditor, wireOf } from './pppEditor'

const fields = schemaFields(linkModel)

/** The form of a PPPoE, PPTP or L2TP link (the plugin's `get`, `add`, `set`, `validate`). */
export const useLinkStore = defineStore('interfaces/ppp/link', () => ({
  editor: pppEditor({
    key: 'ppp',
    suffix: '',
    parse(answer) {
      const { ppp, ports } = PppLinkSchema.parse(answer)
      return { record: ppp, ports }
    },
    fields,
    option: 'ports',
    defaults: linkDefaults,
    wire: wireLink,
    name: 'type',
  }),
}))

/** A link's form: the fields of its type, and a value of each port for each port, in their order. */
export function wireLink(form: ModelValues): Record<string, ModelValue> {
  const type = String(form.type ?? '')
  const body = wireOf(
    fields,
    form,
    (key) => !(linkApplies[key as keyof typeof linkApplies]?.(type) ?? true)
  )
  const ports = [form.ports ?? []].flat()
  for (const field of portFields) {
    const values = [form[field] ?? []].flat().map(String)
    body[field] = ports.map((_, i) => values[i] ?? '')
  }
  return body
}
