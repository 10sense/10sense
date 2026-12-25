import { describe, expect, it, vi } from 'vitest'
import { text } from '@shared/i18n/message'
import type { ModelOptions, ModelValues } from '@/lib/model/wire'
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

describe('modelEditorSlice seeded', () => {
  const open = async (seeded: (() => boolean) | undefined, id?: string) => {
    const editor = modelEditorSlice({
      fields: [{ key: 'port', kind: 'text' }],
      node: 'thing',
      get: async () => ({ thing: { port: '53' } }),
      set: async () => ({ result: 'saved' }),
      errors: { load: text('Load.'), save: text('Save.'), rejected: text('Rejected.') },
      notify: { created: 'common.save', saved: 'common.save' },
      describe: () => 'thing',
      onSaved: async () => {},
      seeded,
    })
    await editor.open(id)
    return editor.detail!
  }

  it('marks a new record that has values of its context', async () => {
    expect((await open(() => true)).seeded).toBe(true)
  })

  it.each([
    ['a new record without them', () => false, undefined],
    ['a new record of a model that has none', undefined, undefined],
    ['an existing record', () => true, 't1'],
  ])('does not mark %s', async (_, seeded, id) => {
    expect((await open(seeded, id)).seeded).toBeFalsy()
  })
})

describe("modelEditorSlice and the model's rules", () => {
  const editorWith = async (verify: boolean) => {
    const set = vi.fn(async () => ({ result: 'saved' }))
    const editor = modelEditorSlice({
      fields: [{ key: 'port', kind: 'text' }],
      node: 'thing',
      get: async () => ({ thing: { port: '53' } }),
      set,
      ...(verify && { verify: async () => ({ result: 'ok' }) }),
      errors: { load: text('Load.'), save: text('Save.'), rejected: text('Rejected.') },
      notify: { created: 'common.save', saved: 'common.save' },
      describe: () => 'thing',
      onSaved: async () => {},
      rules: { port: { type: 'IntegerField', max: 100 } },
    })
    await editor.open('t1')
    return { editor, set }
  }

  it('holds a save that fails a rule, where the firewall does not check the form', async () => {
    const { editor, set } = await editorWith(false)
    expect(await editor.save({ port: '500' })).toBe(false)
    expect(set).not.toHaveBeenCalled()
    expect(Object.keys(editor.validations)).toEqual(['port'])
  })

  it('leaves it to the firewall, where it checks the form too', async () => {
    const { editor, set } = await editorWith(true)
    expect(await editor.save({ port: '500' })).toBe(true)
    expect(set).toHaveBeenCalledOnce()
  })
})
