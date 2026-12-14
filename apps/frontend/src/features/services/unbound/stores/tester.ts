import { defineStore } from 'pinia'
import { postJson } from '@/lib/api'
import { dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { BlocklistTestSchema } from '@shared/zod/services/unbound.dto'
import type { z } from 'zod'

type BlocklistTestRow = z.infer<typeof BlocklistTestSchema>

export interface BlocklistTest {
  domain: string
  /** "OK", or why the domain could not be tested. */
  status: string
  /** "Block", "Pass", ... */
  action: string
  blocklist: string
  category: string
  description: string
  priority: string
  sourceNets: string[]
  /** The address a blocked query gets. */
  address: string
  rcode: string
}

/**
 * The answer to a test. The firewall answers `{"status":"error"}` instead of
 * results (`refused`) when its test script prints nothing: the script needs
 * the blocklist data, which applying the blocklists writes.
 */
export type BlocklistTestAnswer = { refused: true } | { refused: false; rows: BlocklistTest[] }

type TestRow = Extract<BlocklistTestRow, readonly unknown[]>[number]
type SingleAnswer = Exclude<BlocklistTestRow, readonly unknown[]>

const emptyMatch = {
  bl: '',
  category: '',
  description: '',
  prio: '',
  source_nets: '',
  address: '',
  rcode: '',
}

function toTest(row: TestRow): BlocklistTest {
  return {
    domain: row.domain,
    status: row.status,
    action: row.action,
    blocklist: row.bl,
    category: row.category,
    description: row.description,
    priority: String(row.prio),
    sourceNets: [row.source_nets]
      .flat()
      .flatMap((nets) => nets.split(','))
      .filter(Boolean),
    address: row.address,
    rcode: row.rcode,
  }
}

/** What the blocklists do with domains (DiagnosticsController `test_blocklist`). */
export const useUnboundTesterStore = defineStore('services/unbound/tester', () => {
  /** Tests the domains for a client address; localhost when empty. */
  const results = dataSlice<BlocklistTestAnswer, [domains: string[], source: string]>({
    loadFailed: msg('services.unbound.tester.errors.test'),
    async fetch(domains, source) {
      const ask = async (domain: string) =>
        BlocklistTestSchema.parse(
          await postJson('/unbound/diagnostics/test_blocklist', { domain, src: source })
        )
      const answer = await ask(domains.join(','))
      if (Array.isArray(answer)) return { refused: false, rows: answer.map(toTest) }
      if (answer.status === 'error') return { refused: true }
      // An older firewall tested the whole list as one name: ask again per domain.
      const answers =
        domains.length === 1 ? [answer] : await Promise.all(domains.map((domain) => ask(domain)))
      const single = answers.filter((one): one is SingleAnswer => !Array.isArray(one))
      if (single.length < answers.length || single.some((one) => one.status === 'error')) {
        return { refused: true }
      }
      return {
        refused: false,
        rows: single.map(({ status, action, policy }, i) =>
          toTest({ ...emptyMatch, ...policy, domain: domains[i]!, status, action })
        ),
      }
    },
  })

  return { results }
})
