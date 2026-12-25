import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { downloadFailure, downloadFile } from '@/lib/download'
import { jobCommand, type JobCommand } from '@/lib/jobs'
import { nodeOf, readModel, type ModelOptions } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { msg } from '@shared/i18n/message'
import { DiagnosticsPacketCapture } from '@shared/api/generated/rules/diagnostics'
import {
  CaptureCreateSchema,
  CaptureJobsSchema,
  CaptureViewSchema,
  type CaptureJobWire,
} from '@shared/zod/diagnostics/packetCapture.dto'
import { actionSlice, dataSlice, listSlice, modelEditorSlice } from '@/store/slices'
import { captureModel, type CaptureDetail } from '../models'

// Packet capture (OPNsense\Diagnostics\Api\PacketCaptureController). A job is
// a capture on the firewall: `set` stores it (in a file, not the
// configuration), start/stop/remove act on it, search_jobs lists them. A
// started job runs until it has its count of packets or is stopped, whether
// or not this page is open.

export interface CaptureJob {
  id: string
  running: boolean
  description: string
  /** Devices, e.g. `vtnet0`. */
  interfaces: string[]
  promiscuous: boolean
  fam: string
  protocol: string
  protocolNot: boolean
  host: string
  port: string
  portNot: boolean
  snaplen: string
  count: string
}

export interface CapturedPacket {
  /** The firewall's local time, as tcpdump gave it. */
  timestamp: string
  src: string
  dst: string
  raw: string
}

/** The packets captured on one device of a job. */
export interface CapturedInterface {
  device: string
  /** The interface's name, e.g. `LAN`; '' for a device that is not assigned. */
  name: string
  packets: CapturedPacket[]
}

const fields = schemaFields(captureModel)
const node = 'packetcapture'
const isSet = (value: string) => value === '1'

function toJob(row: CaptureJobWire): CaptureJob {
  return {
    id: row.id,
    running: row.status === 'running',
    description: row.description,
    interfaces: row.interface.split(',').filter(Boolean),
    promiscuous: isSet(row.promiscuous),
    fam: row.fam,
    protocol: row.protocol,
    protocolNot: isSet(row.protocol_not),
    host: row.host,
    port: row.port,
    portNot: isSet(row.port_not),
    snaplen: row.snaplen,
    count: row.count,
  }
}

const readForm = async () =>
  readModel(nodeOf(await getJson('/diagnostics/packet_capture/get'), node), fields)

export const usePacketCaptureStore = defineStore('interfaces/packetCapture', () => {
  // Upstream quirk: capture.py tells a running job by `pgrep -f
  // /tmp/captures/<id>`, which also matches the `tcpdump -r` that `view` runs
  // on the job's files. A list read while a view of the job runs says a stopped
  // job runs; its packets are then polled, which keeps it so. The two requests
  // go one at a time.
  let queue: Promise<unknown> = Promise.resolve()
  function oneAtATime<T>(request: () => Promise<T>): Promise<T> {
    const next = queue.then(request, request)
    queue = next.catch(() => {})
    return next
  }

  const list = listSlice<CaptureJob>({
    loadFailed: msg('interfaces.packet_capture.errors.load'),
    async fetch() {
      const { rows } = CaptureJobsSchema.parse(
        await oneAtATime(() => getJson('/diagnostics/packet_capture/search_jobs'))
      )
      isLoaded.value = true
      return rows.map(toJob)
    },
  })
  /** The jobs have loaded once: a job not among them is gone (not so after a failed load). */
  const isLoaded = ref(false)

  /** The form's options, for the labels of the jobs' interfaces, families and protocols. */
  const choices = dataSlice<ModelOptions>({
    loadFailed: msg('interfaces.packet_capture.errors.load_form'),
    fetch: async () => (await readForm()).options,
  })

  /**
   * The job of the open form that was stored but did not start, and the body
   * it was stored with: Save again starts it rather than storing another.
   */
  let unstarted: { uuid: string; body: string } | null = null

  /** Stores the form as a job, unless it is stored already; returns the job's id or the refusal. */
  async function storeJob(body: Record<string, unknown>): Promise<string | object> {
    const sent = JSON.stringify(body)
    if (unstarted?.body === sent) return unstarted.uuid
    if (unstarted) {
      // Edited since: the job that never started is replaced, not kept beside the new one.
      await jobCommand('/diagnostics/packet_capture', 'remove', unstarted.uuid).catch(() => {})
      unstarted = null
    }
    const created = CaptureCreateSchema.parse(
      await postJson('/diagnostics/packet_capture/set', body)
    )
    if (created.result !== 'ok') return created
    if (!created.uuid) return { result: 'failed' }
    unstarted = { uuid: created.uuid, body: sent }
    return created.uuid
  }

  /** Creates a job and starts it: the drawer's Save. */
  const editor = modelEditorSlice({
    fields,
    node,
    rules: DiagnosticsPacketCapture,
    get: () => {
      unstarted = null
      return getJson('/diagnostics/packet_capture/get')
    },
    // The model requires a family but has no default (upstream's form shows Any).
    initial: (form) => ({ ...form, 'settings.fam': form['settings.fam'] || 'any' }),
    async set(_id, body) {
      const uuid = await storeJob(body)
      if (typeof uuid !== 'string') return uuid
      let reasons
      try {
        reasons = await jobCommand('/diagnostics/packet_capture', 'start', uuid)
      } finally {
        // Stored, started or not: the list shows it.
        void list.load()
      }
      if (!reasons) {
        unstarted = null
        return { result: 'saved' }
      }
      return { result: 'failed', messages: reasons.flatMap((r) => ('text' in r ? [r.text] : [])) }
    },
    errors: {
      load: msg('interfaces.packet_capture.errors.load_form'),
      save: msg('interfaces.packet_capture.errors.start'),
      rejected: msg('interfaces.packet_capture.errors.start_rejected'),
    },
    notify: {
      created: 'interfaces.packet_capture.notify.started',
      saved: 'interfaces.packet_capture.notify.started',
    },
    describe: (form) =>
      String(form['settings.description'] || '') ||
      [form['settings.interface'] ?? []].flat().join(', '),
    onSaved: () => list.load(),
  })

  /** Starts or stops a job. */
  const control = actionSlice<[command: Exclude<JobCommand, 'remove'>, id: string]>({
    failed: (command) => msg(`interfaces.packet_capture.errors.${command}`),
    key: (_, id) => id,
    async run(command, id) {
      const reasons = await jobCommand('/diagnostics/packet_capture', command, id)
      await list.load()
      return reasons
    },
  })

  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('interfaces.packet_capture.errors.remove', { name }),
    done: (_, name) => msg('interfaces.packet_capture.notify.removed', { name }),
    async run(id) {
      const reasons = await jobCommand('/diagnostics/packet_capture', 'remove', id)
      await list.load()
      return reasons
    },
  })

  /** The pcap files of a job, in a zip archive. */
  const download = actionSlice<[id: string]>({
    failed: msg('interfaces.packet_capture.errors.download'),
    failure: downloadFailure,
    key: (id) => id,
    run: (id) =>
      downloadFile(
        '/diagnostics/packet_capture/download/{jobid}',
        { jobid: id },
        { fallbackName: `${id}.zip` }
      ),
  })

  /** What tcpdump reads from a job's files, at a level of detail. */
  const packets = dataSlice<CapturedInterface[], [id: string, detail: CaptureDetail]>({
    loadFailed: msg('interfaces.packet_capture.errors.view'),
    async fetch(id, detail) {
      const view = CaptureViewSchema.parse(
        await oneAtATime(() =>
          getJson('/diagnostics/packet_capture/view/{jobid}/{detail}', { jobid: id, detail })
        )
      )
      if (view.status !== 'ok') throw new Error(`view: ${view.status}`)
      return Object.entries(view.interfaces ?? {}).map(([device, { name, rows }]) => ({
        device,
        name: name ?? '',
        packets: rows.map((row) => ({
          timestamp: row.timestamp,
          src: row.esrc ?? '',
          dst: row.edst ?? '',
          raw: row.raw.trimEnd(),
        })),
      }))
    },
  })

  return { list, isLoaded, choices, editor, control, removal, download, packets }
})
