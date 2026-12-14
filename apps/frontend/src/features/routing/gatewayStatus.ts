import type { Severity } from '@/features/app/components/table/status'

export type { Severity }

/**
 * Severity of a gateway status. Upstream's GUI derives the colour from the
 * translated status text, which breaks in other languages. `label_class`
 * (e.g. "fa fa-plug text-success") does not depend on the language.
 */
export function gatewaySeverity(labelClass: string): Severity {
  const match = /text-(success|warning|danger)/.exec(labelClass)
  return (match?.[1] as Severity | undefined) ?? 'secondary'
}
