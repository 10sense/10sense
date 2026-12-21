import { defineAsyncComponent, type Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { ParseKeys } from 'i18next'
import { interfacesPaths } from '@/features/interfaces/paths'
import { routingPaths } from '@/features/routing/paths'
import type { WidgetOptions } from './options'
import { gatewaysOptions } from './schemas'

/**
 * A widget type 10sense draws, under upstream's type id
 * (www/js/widgets/Metadata/*.xml). Its grid options are those of upstream's
 * widget class (`getGridOptions`), so a tile is sized the same in both GUIs.
 */
export interface WidgetType {
  titleKey: ParseKeys
  component: Component
  /** The 10sense page for upstream's `link`; shown only when the server sends a link. */
  route?: RouteLocationRaw
  /** Upstream's `sizeToContent`: grow to fit, up to this many pixels (true: no limit). */
  sizeToContent?: number | boolean
  minW?: number
  /** Width of a new tile, in columns of 12. */
  w?: number
  /** What the user may set per instance (upstream's getWidgetOptions). */
  options?: WidgetOptions
}

const widget = (load: () => Promise<{ default: Component }>) => defineAsyncComponent(load)

export const widgetTypes: Record<string, WidgetType> = {
  systeminformation: {
    titleKey: 'dashboard.system_information.title',
    component: widget(() => import('./SystemInformationWidget.vue')),
  },
  interfaces: {
    titleKey: 'dashboard.interfaces.title',
    component: widget(() => import('./InterfacesWidget.vue')),
    route: interfacesPaths.interfaces,
    sizeToContent: 650,
  },
  gateways: {
    titleKey: 'dashboard.gateways.title',
    component: widget(() => import('./GatewaysWidget.vue')),
    route: routingPaths.gateways,
    sizeToContent: 650,
    options: gatewaysOptions,
  },
}

/** Upstream's WidgetInstance.createGridItem: every tile is at least two columns wide. */
export const MIN_W = 2
