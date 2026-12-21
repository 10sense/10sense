import type { Option } from '@shared/zod/common.dto'
import { loadGateways, type Gateway } from './data'
import type { WidgetOptions } from './options'

// The options of each widget type, after upstream's getWidgetOptions.

export const gatewayChoices = (gateways: Gateway[]): Option[] =>
  gateways.map(({ id, name }) => ({ value: id, label: name }))

/** Gateways.js: which gateways to show, all by default. */
export const gatewaysOptions = {
  gateways: {
    type: 'select_multiple',
    label: 'dashboard.gateways.options.gateways',
    choices: async () => gatewayChoices(await loadGateways()),
    default: (choices) => choices.map((choice) => choice.value),
  },
} satisfies WidgetOptions
