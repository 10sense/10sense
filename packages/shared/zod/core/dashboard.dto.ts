import { z } from 'zod'
import { phpRecord } from '../common.dto'

// core/dashboard (OPNsense\Core\Api\DashboardController). Untyped in the
// OpenAPI spec; the shapes come from the PHP and from what upstream's
// www/js/opnsense_widgets.js saves. The layout is upstream's own format and
// must survive a round trip unchanged, so every object keeps the keys it does
// not name (looseObject).

/** One widget type the user may place: its endpoints pass the ACL and its JS is installed. */
export const DashboardModuleSchema = z.looseObject({
  id: z.string(),
  /** The upstream script, relative to /usr/local/opnsense/www/js/widgets/. */
  module: z.string(),
  /** Upstream page for the widget's title; empty when the user may not open it. */
  link: z.string(),
  /** Several instances may be placed. */
  multiple: z.boolean(),
  /** Upstream's translated texts, `title` among them. PHP sends [] when there are none. */
  translations: phpRecord(z.string()),
})

/** Grid units; upstream's own default layout writes some of them as strings ("4"). */
const GridNumberSchema = z.coerce.number().int()

/** Where a widget sits: GridStack units, `h` in pixels (cellHeight 1). */
export const WidgetLayoutSchema = z.looseObject({
  x: GridNumberSchema.optional(),
  y: GridNumberSchema.optional(),
  w: GridNumberSchema.optional(),
  h: GridNumberSchema.optional(),
})

export const WidgetEntrySchema = WidgetLayoutSchema.extend({
  /** The instance; older entries have only this, and it is then the type as well. */
  id: z.string(),
  type: z.string().optional(),
  /** The widget's own options, by upstream's names. */
  widget: phpRecord(z.unknown()).optional(),
})

export const DashboardLayoutSchema = z.looseObject({
  options: phpRecord(z.unknown()).default({}),
  widgets: z.array(WidgetEntrySchema).default([]),
  /** One layout for each column count it was saved in: columns → instance id → place. */
  layouts: phpRecord(phpRecord(WidgetLayoutSchema)).default({}),
})

/** get_dashboard and get_defaults. */
export const DashboardResponseSchema = z.object({
  modules: z.array(DashboardModuleSchema),
  dashboard: DashboardLayoutSchema,
})

/** save_widgets and restore_defaults: anything but "saved" did not save. */
export const DashboardSaveResultSchema = z.looseObject({ result: z.string() })

export type DashboardModule = z.infer<typeof DashboardModuleSchema>
export type WidgetLayout = z.infer<typeof WidgetLayoutSchema>
export type WidgetEntry = z.infer<typeof WidgetEntrySchema>
export type DashboardLayout = z.infer<typeof DashboardLayoutSchema>
export type DashboardResponse = z.infer<typeof DashboardResponseSchema>
