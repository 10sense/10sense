import { inject, type Ref, type ComputedRef, type InjectionKey } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

/** What a tile tells the frame of the widget in it (see `DashboardTile`, `WidgetFrame`). */
export interface TileContext {
  title: ComputedRef<string>
  /** The user may open the widget's page upstream (the firewall sent its link). */
  linked: ComputedRef<boolean>
  /** The 10sense page of the widget, when the user may open upstream's. */
  link: ComputedRef<RouteLocationRaw | undefined>
  editing: ComputedRef<boolean>
  /** The draft is being saved or replaced: no change now. */
  locked: ComputedRef<boolean>
  /** The tile's width, in columns of the grid (upstream's `gs-w`). */
  columns: ComputedRef<number>
  /** The tile's width on the screen, in pixels. */
  width: Readonly<Ref<number>>
  /** The type may be placed more than once. */
  multiple: ComputedRef<boolean>
  /** The type has options to set. */
  configurable: ComputedRef<boolean>
  configure(): void
  duplicate(): void
  remove(): void
}

export const tileKey: InjectionKey<TileContext> = Symbol('dashboard-tile')

export function useTile(): TileContext {
  const tile = inject(tileKey)
  if (!tile) throw new Error('A dashboard widget must be rendered in a DashboardTile')
  return tile
}

/** The props of every widget component: the instance's own options, by upstream's names. */
export interface WidgetProps {
  config: Record<string, unknown>
}

/**
 * From how many pixels a widget shows its tables rather than a chart, as
 * upstream (InterfaceStatistics.js, Firewall.js). Not in columns: a tile over
 * all three columns of a narrower grid is wide too.
 */
export const WIDE_PIXELS = 700
