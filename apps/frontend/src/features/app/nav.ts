import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'

/** One tier 1 item. Without `to` or `href` it has no page yet and is shown disabled. */
export interface NavItemDef {
  label: string
  icon?: IconDefinition
  /** Target path. The item is active on this path and anything below it. */
  to?: string
  /** External link, opened in a new tab. */
  href?: string
}

export interface NavGroupDef {
  heading?: string
  items: NavItemDef[]
}

/** A context-panel tab (tier 2 sub-view). */
export interface PanelTabDef {
  label: string
  to: string
}
