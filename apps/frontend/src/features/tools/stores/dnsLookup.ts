import { DnsResultSchema } from '@shared/zod/diagnostics/dns.dto'
import { DiagnosticsDnsDiagnostics } from '@shared/api/generated/rules/diagnostics'
import { msg } from '@shared/i18n/message'
import { dnsFields } from '../fields'
import { toolRunSlice, type ToolRunSlice } from './toolRun'

// DNS lookup (OPNsense\Diagnostics\Api\DnsDiagnosticsController), part of the
// tools store (`useToolsStore().dns`). `set` queries A, AAAA, MX and TXT
// records of a name, or the PTR record of an address, and answers when done.
// Records are shown as the firewall reports them, split into their fields.

export interface DnsRecord {
  type: string
  name: string
  ttl: string
  /** The record data; the whole line when it doesn't split into fields. */
  data: string
  server: string
  queryTime: string
}

export interface DnsResult {
  records: DnsRecord[]
  /** Why the lookup failed, as the firewall words it. */
  error: string
}

/** The server the form starts with. */
const DEFAULT_SERVER = '1.1.1.1'

export type DnsSlice = ToolRunSlice<DnsResult>

/** A record line is tab separated: name, TTL, class, type, data. */
function record(type: string, line: string, server: string, queryTime: string): DnsRecord {
  const [name, ttl, , , ...data] = line.split('\t')
  return data.length > 0 && name !== undefined && ttl !== undefined
    ? { type, name, ttl, data: data.join('\t'), server, queryTime }
    : { type, name: '', ttl: '', data: line, server, queryTime }
}

export function dnsLookupSlice(): DnsSlice {
  return toolRunSlice({
    api: { get: '/diagnostics/dns_diagnostics/get', set: '/diagnostics/dns_diagnostics/set' },
    model: 'dns',
    fields: dnsFields,
    rules: DiagnosticsDnsDiagnostics,
    // The firewall's default is empty (its own resolver); start from a public one.
    defaults: (values) => ({
      ...values,
      'settings.server': values['settings.server'] || DEFAULT_SERVER,
    }),
    resultSchema: DnsResultSchema,
    result: (response) => {
      const records: DnsRecord[] = []
      let error = ''
      for (const [type, set] of Object.entries(response)) {
        if (typeof set === 'string') {
          if (type === 'error_message') error = set
          continue
        }
        for (const line of set.answers)
          records.push(record(type, line, set.server ?? '', set.query_time ?? ''))
      }
      return { records, error }
    },
    // `drill` runs once per record type, each with its own timeout.
    timeout: 60_000,
    messages: {
      load: msg('tools.dns.errors.load'),
      rejected: msg('tools.dns.errors.rejected'),
      run: msg('tools.dns.errors.run'),
      empty: msg('tools.dns.errors.empty'),
    },
  })
}
