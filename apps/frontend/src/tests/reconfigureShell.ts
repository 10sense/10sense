import { defineComponent, h, type Component } from 'vue'
import ReconfigureOrchestrator from '@/features/app/reconfigure/ReconfigureOrchestrator.vue'

/**
 * `component` under the app shell's orchestrator, for a spec of the real
 * pending-changes button (stubbed in specs by default, see setup.ts): give
 * the route `meta: { page }` and `global.stubs: { PendingChangesButton: false }`.
 */
export function inShell(component: Component, props: Record<string, unknown> = {}) {
  return defineComponent({
    setup: () => () => h(ReconfigureOrchestrator, null, () => h(component, props)),
  })
}
