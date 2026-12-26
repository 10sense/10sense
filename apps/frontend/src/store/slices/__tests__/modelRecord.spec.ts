import { describe, expect, it, vi } from 'vitest'
import { text } from '@shared/i18n/message'
import type { ModelOptions, ModelValues } from '@/lib/model/wire'
import { modelEditorSlice, seedWith, type ModelEditorOptions } from '@/store/slices'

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

describe('modelEditorSlice seed', () => {
  const open = async (options: Pick<ModelEditorOptions, 'initial' | 'seed'>, id?: string) => {
    const editor = modelEditorSlice({
      fields: [
        { key: 'port', kind: 'text' },
        { key: 'host', kind: 'text' },
      ],
      node: 'thing',
      get: async () => ({ thing: { port: '53', host: '' } }),
      set: async () => ({ result: 'saved' }),
      errors: { load: text('Load.'), save: text('Save.'), rejected: text('Rejected.') },
      notify: { created: 'common.save', saved: 'common.save' },
      describe: () => 'thing',
      onSaved: async () => {},
      ...options,
    })
    await editor.open(id)
    return editor.detail!
  }
  const initial = (form: ModelValues): ModelValues => ({ ...form, port: '853' })

  it('opens a new record with the form it returns, seeded', async () => {
    const detail = await open({ seed: (form) => ({ ...form, host: 'nas' }) })
    expect(detail.form).toEqual({ port: '53', host: 'nas' })
    expect(detail.seeded).toBe(true)
  })

  it('leaves a new record on its defaults when it returns none, not seeded', async () => {
    const detail = await open({ initial, seed: () => undefined })
    expect(detail.form).toEqual({ port: '853', host: '' })
    expect(detail).not.toHaveProperty('seeded')
  })

  it('does not take defaults alone for a seed', async () => {
    expect(await open({ initial })).not.toHaveProperty('seeded')
  })

  it('is given what `initial` returned, and the options', async () => {
    const seed = vi.fn((form: ModelValues) => form)
    const { options } = await open({ initial, seed })
    expect(seed).toHaveBeenCalledExactlyOnceWith({ port: '853', host: '' }, options)
  })

  it('is not asked for an existing record', async () => {
    const seed = vi.fn((form: ModelValues) => form)
    const detail = await open({ seed }, 't1')
    expect(seed).not.toHaveBeenCalled()
    expect(detail.form).toEqual({ port: '53', host: '' })
    expect(detail).not.toHaveProperty('seeded')
  })
})

describe('seedWith', () => {
  const form = { port: '53', host: '' }

  it('lays the values over the form', () => {
    expect(seedWith(() => ({ host: 'nas' }))(form)).toEqual({ port: '53', host: 'nas' })
  })

  it.each([
    ['an empty object', {}],
    ['null', null],
  ])('gives no form for %s', (_, values) => {
    expect(seedWith(() => values)(form)).toBeUndefined()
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
