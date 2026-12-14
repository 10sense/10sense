import { defineStore } from 'pinia'
import { dnsLookupSlice } from './dnsLookup'
import { pingSlice } from './ping'
import { portProbeSlice } from './portProbe'
import { traceRouteSlice } from './traceRoute'

export type { DnsRecord, DnsSlice } from './dnsLookup'
export type { PingJob, PingSlice } from './ping'
export type { ProbeSlice } from './portProbe'
export type { TraceSlice } from './traceRoute'
export type { TraceHopWire as TraceHop } from '@shared/zod/diagnostics/traceroute.dto'

// Network tools, shown under both Routing and Interfaces: ping (./ping), trace
// route (./traceRoute), port probe (./portProbe) and DNS lookup (./dnsLookup).
// Views read a tool with `toRefs(store.ping)`.
export const useToolsStore = defineStore('tools', () => ({
  ping: pingSlice(),
  trace: traceRouteSlice(),
  probe: portProbeSlice(),
  dns: dnsLookupSlice(),
}))
