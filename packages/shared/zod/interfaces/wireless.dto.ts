import { z } from 'zod'

// The plugin's wireless status (OPNsense\Tensense\Api\WirelessController), what
// the legacy status_wireless.php shows. Its numbers are ifconfig's, as text.

const number = z.coerce.number()

export const WirelessDevicesSchema = z.looseObject({
  devices: z.array(
    z.looseObject({
      device: z.string(),
      mode: z.enum(['bss', 'adhoc', 'hostap']).catch('bss'),
      /** The interface on it, by key and name. */
      interface: z.string().nullable(),
      label: z.string().nullable(),
    })
  ),
})
export type WirelessTarget = z.infer<typeof WirelessDevicesSchema>['devices'][number]

/** The last scan and the stations of a device. */
export const WirelessStatusSchema = z.looseObject({
  /** The device exists; until it is applied it does not. */
  present: z.boolean(),
  networks: z.array(
    z.looseObject({
      /** Empty when hidden. */
      ssid: z.string(),
      bssid: z.string(),
      channel: number,
      /** Mbit/s */
      rate: number,
      /** dBm, as `noise`. */
      signal: number,
      noise: number,
      interval: number,
      caps: z.string(),
    })
  ),
  stations: z.array(
    z.looseObject({
      address: z.string(),
      aid: number,
      channel: number,
      /** Mbit/s */
      rate: number,
      /** dB above the noise. */
      signal: number,
      /** Seconds. */
      idle: number,
      caps: z.string(),
      flags: z.string(),
    })
  ),
})
export type WirelessStatus = z.infer<typeof WirelessStatusSchema>
export type WirelessNetwork = WirelessStatus['networks'][number]
export type WirelessStation = WirelessStatus['stations'][number]
