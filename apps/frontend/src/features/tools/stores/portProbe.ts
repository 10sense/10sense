import { PortprobeResultSchema } from '@shared/zod/diagnostics/portprobe.dto'
import { DiagnosticsPortprobe } from '@shared/api/generated/rules/diagnostics'
import { msg } from '@shared/i18n/message'
import { probeFields } from '../fields'
import { toolRunSlice, type ToolRunSlice } from './toolRun'

// Port probe (OPNsense\Diagnostics\Api\PortprobeController), part of the tools
// store (`useToolsStore().probe`). `set` runs `nc` against the port and
// answers when it is done; `nc` gives up after 10 s. Output is shown as the
// firewall reports it.

export interface ProbeResult {
  /** The connection outcome, as `nc` words it. */
  message: string
  /** The text the server sent, when asked for. */
  payload: string
}

export type ProbeSlice = ToolRunSlice<ProbeResult>

export function portProbeSlice(): ProbeSlice {
  return toolRunSlice({
    api: { get: '/diagnostics/portprobe/get', set: '/diagnostics/portprobe/set' },
    model: 'portprobe',
    fields: probeFields,
    rules: DiagnosticsPortprobe,
    resultSchema: PortprobeResultSchema,
    result: ({ message = '', payload = '' }) => (message || payload ? { message, payload } : null),
    timeout: 60_000,
    messages: {
      load: msg('tools.probe.errors.load'),
      rejected: msg('tools.probe.errors.rejected'),
      run: msg('tools.probe.errors.run'),
      empty: msg('tools.probe.errors.empty'),
    },
  })
}
