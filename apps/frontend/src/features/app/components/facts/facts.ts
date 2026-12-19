import type { InjectionKey } from 'vue'

/** How many columns a `FactList` has: a wide `FactItem` takes them all. */
export const factColumnsKey: InjectionKey<number> = Symbol('factColumns')
