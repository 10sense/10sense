import type { VueWrapper } from '@vue/test-utils'
import RouteDrawer from '@/features/app/components/RouteDrawer.vue'

/** Whether the drawer in `wrapper` has unsaved edits, about which leaving it would ask. */
export function hasUnsavedChanges(wrapper: VueWrapper): boolean {
  return wrapper.findComponent(RouteDrawer).vm.dirty
}
