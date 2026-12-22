import { z } from 'zod'

// These actions are untyped in the OpenAPI spec; the shapes come from
// OPNsense\Diagnostics\Api\SystemController.

export const SystemInformationSchema = z.object({
  name: z.string(),
  versions: z.array(z.string()),
  /** A sentence: updates are pending, or a check is due. */
  updates: z.string().optional(),
})

export const SystemTimeSchema = z.object({
  uptime: z.string(),
  loadavg: z.string(),
  datetime: z.string(),
  config: z.string(),
})

const count = z.coerce.number().catch(0)

/**
 * `system_resources`: memory in bytes, and the same in MB (`_frmt`); `arc` is
 * ZFS's cache, which counts as used, and is left out without ZFS.
 */
export const SystemResourcesSchema = z.looseObject({
  memory: z.looseObject({
    total_frmt: count,
    used_frmt: count,
    arc_frmt: count.optional(),
  }),
})

/** `system_disk`: each mounted file system, in bytes. */
export const SystemDiskSchema = z.looseObject({
  devices: z
    .array(
      z.looseObject({
        device: z.string(),
        type: z.string().catch(''),
        mountpoint: z.string(),
        total_bytes: count,
        used_bytes: count,
        used_pct: count,
      })
    )
    .catch([]),
})

/** `system_swap` (swapinfo.py): each swap device, in KB; none without swap. */
export const SystemSwapSchema = z.looseObject({
  swap: z.array(z.looseObject({ device: z.string(), total: count, used: count })).catch([]),
})

/** `system_mbuf`: netstat's mbuf statistics, of which the clusters in use and their limit. */
export const SystemMbufSchema = z.looseObject({
  'mbuf-statistics': z.looseObject({ 'cluster-total': count, 'cluster-max': count }),
})

/**
 * `system_temperature`: a reading per sensor that the thermal sensor setting
 * makes available; none without one. `temperature` is in °C.
 */
export const SystemTemperatureSchema = z
  .array(
    z.looseObject({
      device: z.string(),
      device_seq: count,
      type: z.string().catch('other'),
      type_translated: z.string().catch(''),
      temperature: count,
    })
  )
  .catch([])

/** CpuUsageController `stream`: an event a second, each a share in percent. */
export const CpuUsageEventSchema = z.looseObject({
  total: count,
  user: count,
  sys: count,
  intr: count,
})

/** CpuUsageController `getcputype`: the model, cores and threads, as a sentence. */
export const CpuTypeSchema = z.array(z.string()).catch([])

export type SystemInformation = z.infer<typeof SystemInformationSchema>
export type SystemTime = z.infer<typeof SystemTimeSchema>
