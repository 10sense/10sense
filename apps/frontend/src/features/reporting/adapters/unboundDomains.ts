import { formatNumber } from '@/lib/format'
import { categorySource } from '@/features/app/components/charts/categorySource'
import type { DomainCount } from '../stores/unboundOverview'

/** The most asked for domains, each with its count and share written out by `note`. */
export const unboundDomainsSource = (
  domains: readonly DomainCount[],
  { name, note }: { name: string; note: (domain: DomainCount) => string }
) =>
  categorySource(
    name,
    domains.map((domain) => ({ label: domain.domain, value: domain.total, note: note(domain) })),
    formatNumber
  )
