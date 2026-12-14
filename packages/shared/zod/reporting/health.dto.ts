import { z } from 'zod'
import { phpRecord } from '../common.dto'

// OPNsense\Diagnostics\Api\SystemhealthController.

export const HealthSettingsSchema = z.looseObject({
  systemhealth: z.looseObject({ enabled: z.string() }),
})

export const HealthReportsSchema = z.looseObject({
  /** Topic ("traffic") to its items ("lan"). */
  data: phpRecord(z.array(z.string())),
  files: z.array(z.looseObject({ key: z.string(), filename: z.string() })),
  interfaces: phpRecord(z.looseObject({ descr: z.string() })),
})

const texts = () => phpRecord(z.string().nullable()).optional()

export const HealthReportSchema = z.looseObject({
  /** In seconds; absent when there is no such report. */
  lastupdate: z.number().optional(),
  set: z
    .union([
      z.looseObject({
        data: z.array(
          z.looseObject({
            key: z.string(),
            /** Time in milliseconds and value. */
            values: z.array(z.tuple([z.number(), z.number().nullable()])),
          })
        ),
      }),
      z.array(z.never()),
    ])
    .transform((set) => (Array.isArray(set) ? [] : set.data)),
  'y-axis_label': z.union([z.string(), z.array(z.never()), z.null()]).optional(),
  // The rest is only there since 26.7.
  /** Axis id ("y", "y1") to its text. */
  axis_labels: texts(),
  /** Series to axis id; "y" when it is not listed. */
  field_axes: texts(),
  /** Series to the factor that brings its values into its unit. */
  field_scales: texts(),
  field_units: texts(),
})
