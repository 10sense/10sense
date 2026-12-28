import { vi } from 'vitest'
import { defineComponent, h, type Component } from 'vue'
import { sources } from '@/features/app/reconfigure/registry'
import ReconfigureOrchestrator from '@/features/app/reconfigure/ReconfigureOrchestrator.vue'
import type { Source } from '@/features/app/stores/reconfigureStore'
import { applySlice } from '@/store/slices'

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

/**
 * The slice of a source that a page declares, as a store has it, with `run` in
 * place of its request: also for the buttons, which apply the declared source.
 * Until the next call for the same source.
 */
export function stubbedSlice(id: string, run: Source['run'] = async () => ({ status: 'ok' })) {
  const { source } = sources[id]!
  vi.spyOn(source, 'run').mockImplementation(run)
  return applySlice(source)
}
