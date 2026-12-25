import { z } from 'zod'

// The search rows of the device types (OPNsense\Interfaces\Api\
// <Type>SettingsController::searchItemAction). Records are read field by field
// with `readModel` (lib/model/wire). A `%field` holds the display name of an
// option field.

const text = z.string().catch('')
const name = text.optional()

/** vlan_settings: `vlanif` gains " [<interface>]" when the device is assigned. */
export const VlanSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      vlanif: text,
      if: text,
      '%if': name,
      tag: text,
      descr: text,
    })
  ),
})

/** lagg_settings: `members` are device names. */
export const LaggSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      laggif: text,
      members: text,
      '%members': name,
      proto: text,
      '%proto': name,
      descr: text,
    })
  ),
})

/** bridge_settings: `members` are interface identifiers, `%members` their names. */
export const BridgeSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      bridgeif: text,
      members: text,
      '%members': name,
      descr: text,
    })
  ),
})

/** loopback_settings: device `lo<deviceId>`. */
export const LoopbackSearchSchema = z.looseObject({
  rows: z.array(z.looseObject({ uuid: z.string(), deviceId: text, description: text })),
})

/** tap_settings: device `tap<deviceId>`, also in `deviceName`. */
export const TapSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({ uuid: z.string(), deviceId: text, deviceName: name, description: text })
  ),
})

/** gif_settings: the local address is an interface, a virtual IP or an address. */
export const GifSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      gifif: text,
      'local-addr': text,
      'remote-addr': text,
      descr: text,
    })
  ),
})

/** gre_settings: as gif_settings. */
export const GreSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      greif: text,
      'local-addr': text,
      'remote-addr': text,
      descr: text,
    })
  ),
})

/** vxlan_settings: device `vxlan<deviceId>`. */
export const VxlanSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      deviceId: text,
      vxlanid: text,
      vxlanlocal: text,
    })
  ),
})

/**
 * wireless_settings. Not loose, as the others: the answer also has the passphrase,
 * the WEP keys and the 802.1X secret, which are dropped here.
 */
export const WirelessSearchSchema = z.looseObject({
  rows: z.array(
    z.object({
      uuid: z.string(),
      cloneif: text,
      if: text,
      mode: text,
      '%mode': name,
      ssid: text,
      use_common: text,
      descr: text,
    })
  ),
})

const addressGroup = z.looseObject({
  items: z.record(z.string(), z.string()).optional(),
  title: text,
})

/**
 * get_if_options (gif and gre): the addresses a tunnel's local end can take,
 * in groups (interfaces, CARP, IP alias), and the label of a typed address.
 */
export const IfOptionsSchema = z.looseObject({
  single: z.looseObject({ label: text }).optional(),
  interfaces: addressGroup.optional(),
  carp: addressGroup.optional(),
  ipalias: addressGroup.optional(),
})
