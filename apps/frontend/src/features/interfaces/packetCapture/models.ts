import { bool, defineModel, option, options, text } from '@/lib/model/schema'

/**
 * A capture job's form (PacketCapture.xml), in the order of packetcapture.xml.
 * The model is in memory only: `set` stores the job in a file, not the configuration.
 */
export const captureModel = defineModel({
  /** Devices (`vtnet0`), as ifconfig lists them; labelled with the interface's name. */
  'settings.interface': options(),
  'settings.promiscuous': bool(),
  'settings.fam': option(),
  'settings.protocol_not': bool(),
  'settings.protocol': option(),
  'settings.host': text(),
  'settings.port_not': bool(),
  'settings.port': text(),
  'settings.snaplen': text(),
  'settings.count': text(),
  'settings.description': text(),
})

/** At most this many packets of each interface come with `view` (capture.py stops past it). */
export const viewLimit = 500

/** How much tcpdump prints of each packet (`view`): -q, -v, -vv. */
export const captureDetails = ['normal', 'medium', 'high'] as const
export type CaptureDetail = (typeof captureDetails)[number]
