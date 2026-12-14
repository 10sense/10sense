import { describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { msg } from '@shared/i18n/message'
import { useFieldErrors } from '../useFieldErrors'

/** Runs the composable in a component's setup, where it translates. */
function withSetup<T>(setup: () => T): T {
  let result: T | undefined
  mount(defineComponent({ setup: () => ((result = setup()), () => h('div')) }))
  return result as T
}

describe('useFieldErrors', () => {
  it('hides a message once its field or a field it depends on is edited', () => {
    const draft = ref<{ network: string; gateway: string; descr: string } | null>({
      network: '9.9.9.9',
      gateway: 'Null6',
      descr: '',
    })
    const validations = ref<Record<string, string>>({})
    const { errors, markSubmitted } = withSetup(() =>
      useFieldErrors(draft, validations, { network: ['gateway'] })
    )

    markSubmitted()
    validations.value = { network: 'invalid', descr: 'too long' }
    expect(errors.value).toEqual({ network: 'invalid', descr: 'too long' })

    draft.value!.gateway = 'Null4'
    expect(errors.value).toEqual({ descr: 'too long' })

    draft.value!.gateway = 'Null6' // back to what was submitted
    expect(errors.value).toEqual({ network: 'invalid', descr: 'too long' })

    draft.value!.descr = 'short'
    expect(errors.value).toEqual({ network: 'invalid' })
  })
  it("translates the messages of the form's own checks", () => {
    const draft = ref({ port: '' })
    const validations = ref({ port: msg('app.validation.required') })
    const { errors, markSubmitted } = withSetup(() => useFieldErrors(draft, validations))
    markSubmitted()
    expect(errors.value).toEqual({ port: 'Enter a value.' })
  })
})
