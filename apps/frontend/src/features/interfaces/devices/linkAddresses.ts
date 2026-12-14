import { getJson, type GetPath } from '@/lib/api'
import { dataSlice } from '@/store/slices'
import type { Message } from '@shared/i18n/message'
import type { Option } from '@shared/zod/common.dto'
import { IfOptionsSchema } from '@shared/zod/interfaces/devices.dto'

export interface LinkAddresses {
  /** The firewall's label of a typed address, e.g. "Manual address". */
  manualLabel: string
  /** Interfaces, then CARP and IP alias addresses: their keys and names. */
  options: Option[]
}

/**
 * What a tunnel's local end can take (`get_if_options`, LinkAddressField):
 * upstream replaces the address input with a select of these plus "Manual
 * address".
 */
export function linkAddressesSlice(path: GetPath, loadFailed: Message) {
  return dataSlice<LinkAddresses>({
    loadFailed,
    async fetch() {
      const groups = IfOptionsSchema.parse(await getJson(path))
      const options = [groups.interfaces, groups.carp, groups.ipalias].flatMap((group) =>
        Object.entries(group?.items ?? {}).map(([value, label]) => ({ value, label }))
      )
      return { manualLabel: groups.single?.label ?? '', options }
    },
  })
}
