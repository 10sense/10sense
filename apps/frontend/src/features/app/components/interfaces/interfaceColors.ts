import { computed, inject, provide, toValue } from 'vue'
import type { ComputedRef, InjectionKey, MaybeRefOrGetter } from 'vue'

/** The colour slot (see `dataColor`) of each network interface. */
export type InterfaceColors = ReadonlyMap<string, number>

const key: InjectionKey<ComputedRef<InterfaceColors>> = Symbol('interface colours')

/**
 * Colours go by the place in the list of all interfaces, so choosing which
 * ones to show never changes them.
 */
export const assignInterfaceColors = (interfaces: string[]): InterfaceColors =>
  new Map(interfaces.map((name, i) => [name, i + 1]))

/** Gives the components below the same interface colours; `interfaces` are all there are. */
export function provideInterfaceColors(interfaces: MaybeRefOrGetter<string[]>) {
  const colors = computed(() => assignInterfaceColors(toValue(interfaces)))
  provide(key, colors)
  return colors
}

/** The colours given above this component; none by default. */
export const useInterfaceColors = () =>
  inject(key, () => computed<InterfaceColors>(() => new Map()), true)
