import type { Option } from '@shared/zod/common.dto'

/**
 * A rule's network(s) or port(s) as a cell shows them: an alias, a firewall
 * network or a well-known port by its label ("LAN network", "HTTPS (443)"),
 * anything typed as it is; `!` before an inverted match, as pf writes it. An
 * empty value is the label of the empty option, if any (ports: "any").
 */
export function selectorText(options: readonly Option[] | null, value: string, inverted = false) {
  const labels = new Map(options?.map(({ value: key, label }) => [key, label]))
  const text =
    value === ''
      ? (labels.get('') ?? '')
      : value
          .split(',')
          .filter(Boolean)
          .map((item) => labels.get(item) ?? item)
          .join(', ')
  return inverted && text ? `! ${text}` : text
}
