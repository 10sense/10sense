import { describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { modelValidator } from '@/features/app/validation/formValidator'
import type { ModelValues } from '@/lib/model/wire'
import { useLiveChecks } from '../useLiveChecks'

function withSetup<T>(setup: () => T): T {
  let result: T | undefined
  mount(defineComponent({ setup: () => ((result = setup()), () => h('div')) }))
  return result as T
}

const validator = modelValidator(
  ['domain', 'port'].map((key) => ({ key, kind: 'text' as const })),
  { domain: { required: true }, port: { type: 'PortField' } }
)

describe('useLiveChecks', () => {
  it('marks what is required and shows a message once the field changes', () => {
    const saved = { domain: '', port: '53' }
    const draft = ref<ModelValues>({ ...saved })
    const { errors, required, invalid } = withSetup(() => useLiveChecks(draft, saved, validator))
    // Required and empty: marked, not yet red, but Save is disabled.
    expect(required.value).toEqual(['domain'])
    expect(errors.value).toEqual({})
    expect(invalid.value).toBe(true)

    draft.value = { ...draft.value, port: '70000' }
    expect(errors.value).toEqual({ port: 'Enter a port from 1 to 65535.' })

    draft.value = { domain: 'x', port: '53' }
    draft.value = { domain: '', port: '53' }
    expect(invalid.value).toBe(true)

    draft.value = { domain: 'lab', port: '53' }
    expect(errors.value).toEqual({})
    expect(invalid.value).toBe(false)
  })

  it('shows a failure that is not "required" on a field the user did not change', () => {
    const saved = { domain: 'lab', port: 'x' }
    const { errors } = withSetup(() =>
      useLiveChecks(ref<ModelValues>({ ...saved }), saved, validator)
    )
    expect(errors.value).toEqual({ port: 'Enter a port from 1 to 65535.' })
  })

  it('shows every failure once told to reveal them', () => {
    const saved = { domain: '', port: '53' }
    const reveal = ref(false)
    const { errors } = withSetup(() =>
      useLiveChecks(ref<ModelValues>({ ...saved }), saved, validator, [], () => reveal.value)
    )
    expect(errors.value).toEqual({})
    reveal.value = true
    expect(errors.value).toEqual({ domain: 'Enter a value.' })
  })
})
