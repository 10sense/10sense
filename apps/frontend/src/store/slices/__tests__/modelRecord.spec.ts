import { describe, expect, it, vi } from 'vitest'
import { text } from '@shared/i18n/message'
import type { ModelOptions, ModelValues } from '@/lib/modelForm'
import { modelEditorSlice } from '@/store/slices'

describe('modelEditorSlice initial', () => {
  const initial = vi.fn(
    (form: ModelValues, options: ModelOptions): ModelValues => ({
      ...form,
      port: options.port![1]!.value,
    })
  )
  const open = async (id?: string) => {
    initial.mockClear()
    const editor = modelEditorSlice({
      fields: [{ key: 'port', kind: 'select' }],
      node: 'thing',
      get: async () => ({
        thing: { port: { a: { value: 'A', selected: 1 }, b: { value: 'B', selected: 0 } } },
      }),
      set: async () => ({ result: 'saved' }),
      errors: { load: text('Load.'), save: text('Save.'), rejected: text('Rejected.') },
      notify: { created: 'common.save', saved: 'common.save' },
      describe: () => 'thing',
      onSaved: async () => {},
      initial,
    })
    await editor.open(id)
    return editor.detail!
  }

  it("changes a new record's values, given the options the firewall offers", async () => {
    const { form, options } = await open()
    expect(initial).toHaveBeenCalledExactlyOnceWith({ port: 'a' }, options)
    expect(form).toEqual({ port: 'b' })
  })

  it('leaves an existing record as it is', async () => {
    const { form } = await open('t1')
    expect(initial).not.toHaveBeenCalled()
    expect(form).toEqual({ port: 'a' })
  })
})
