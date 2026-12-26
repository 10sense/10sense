import type { VueWrapper } from '@vue/test-utils'
import RouteDrawer from '@/features/app/components/RouteDrawer.vue'
import type { FormChecksContext } from '@/features/app/composables/useFormChecks'

/** Whether the drawer in `wrapper` has unsaved edits, about which leaving it would ask. */
export function hasUnsavedChanges(wrapper: VueWrapper): boolean {
  // The drawer reads them from the form around it, and exposes neither.
  const { form } = wrapper.findComponent(RouteDrawer).vm as unknown as {
    form: FormChecksContext | null
  }
  return form?.dirty.value ?? false
}
