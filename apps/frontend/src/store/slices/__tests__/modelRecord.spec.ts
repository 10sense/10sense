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

describe('modelEditorSlice save', () => {
  const set =
    vi.fn<(id: string | null, body: Record<string, unknown>) => Promise<{ result: string }>>()
  const open = async (id?: string) => {
    set.mockReset().mockResolvedValue({ result: 'saved' })
    const editor = modelEditorSlice({
      fields: [
        { key: 'role', kind: 'text' },
        { key: 'server', kind: 'text' },
      ],
      node: 'thing',
      get: async () => ({ thing: { role: 'server', server: '10.8.0.0/24' } }),
      set,
      errors: { load: text('Load.'), save: text('Save.'), rejected: text('Rejected.') },
      notify: { created: 'common.save', saved: 'common.save' },
      describe: () => 'thing',
      onSaved: async () => {},
    })
    await editor.open(id)
    return editor
  }
  const edited = { role: 'client', server: 'bad' }

  it.each([undefined, 't1'])(
    'sends a hidden field that the firewall refuses as it was loaded (record %s)',
    async (id) => {
      const editor = await open(id)
      expect(await editor.save(edited, ['server'], ['server'])).toBe(true)
      expect(set.mock.calls[0]?.[1]).toEqual({
        thing: { role: 'client', server: '10.8.0.0/24' },
      })
    }
  )

  it('sends a hidden field that nothing refuses, and any field that shows, as edited', async () => {
    const editor = await open('t1')
    await editor.save(edited, ['server'])
    expect(set.mock.calls[0]?.[1]).toEqual({ thing: edited })
    await editor.save(edited, [], ['server'])
    expect(set.mock.calls[1]?.[1]).toEqual({ thing: edited })
  })
})
