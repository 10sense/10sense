import type { Option } from '@shared/zod/common.dto'

/**
 * A rule's network(s) as a cell shows them: an alias or a firewall network by
 * its label ("LAN network"), anything typed as it is; `!` before an inverted
 * match, as pf writes it.
 */
export function networkText(options: readonly Option[] | null, value: string, inverted = false) {
  const labels = new Map(options?.map(({ value: key, label }) => [key, label]))
  const text = value
    .split(',')
    .filter(Boolean)
    .map((item) => labels.get(item) ?? item)
    .join(', ')
  return inverted && text ? `! ${text}` : text
}
