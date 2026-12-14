import { TraceResultSchema, type TraceHopWire } from '@shared/zod/diagnostics/traceroute.dto'
import { DiagnosticsTraceroute } from '@shared/api/generated/rules/diagnostics'
import { msg } from '@shared/i18n/message'
import { traceFields } from '../fields'
import { toolRunSlice, type ToolRunSlice } from './toolRun'

// Trace route (OPNsense\Diagnostics\Api\TracerouteController), part of the
// tools store (`useToolsStore().trace`). Output is shown as the firewall reports it.
//
// Upstream quirks:
// - `set` runs the trace and answers when it is done; the script gives up
//   after 20 s and returns the hops it has.
// - The script drops hops that don't reply, so hop numbers can have gaps.

export interface TraceResult {
  hops: TraceHopWire[]
  notice: string
  error: string
}

export type TraceSlice = ToolRunSlice<TraceResult>

export function traceRouteSlice(): TraceSlice {
  return toolRunSlice({
    api: { get: '/diagnostics/traceroute/get', set: '/diagnostics/traceroute/set' },
    model: 'traceroute',
    fields: traceFields,
    rules: DiagnosticsTraceroute,
    resultSchema: TraceResultSchema,
    result: (response) => ({
      hops: response.rows,
      notice: response.notice ?? '',
      error: response.error ?? '',
    }),
    // Longer than the script's own limit.
    timeout: 60_000,
    messages: {
      load: msg('tools.trace.errors.load'),
      rejected: msg('tools.trace.errors.rejected'),
      run: msg('tools.trace.errors.run'),
      empty: msg('tools.trace.errors.empty'),
    },
  })
}
