import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { text } from '@shared/i18n/message'
import { modelSettingsSlice, toggleSlice } from '..'

beforeEach(() => setActivePinia(createPinia()))

describe('modelSettingsSlice', () => {
  const make = (verify?: () => Promise<unknown>) => {
    const set = vi.fn<(body: Record<string, unknown>) => Promise<unknown>>(async () => ({
      result: 'saved',
    }))
    const slice = modelSettingsSlice({
      errors: { load: text('Load.'), save: text('Save.'), rejected: text('Rejected.') },
      saved: 'common.save',
      id: 'settings:thing',
      fields: [
        { key: 'general.enabled', kind: 'check' },
        { key: 'general.port', kind: 'text' },
      ],
      node: 'thing',
      get: async () => ({ thing: { general: { enabled: '1', port: '53' } } }),
      set,
      verify,
      rules: { 'general.port': { type: 'IntegerField', max: 100 } },
    })
    return { slice, set }
  }

  it("reads the model's node into the form and writes it back as the firewall takes it", async () => {
    const { slice, set } = make()
    await slice.load()
    expect(slice.form).toEqual({ 'general.enabled': true, 'general.port': '53' })
    slice.form!['general.port'] = '80'
    expect(await slice.save()).toBe(true)
    expect(set).toHaveBeenCalledExactlyOnceWith({
      thing: { general: { enabled: '1', port: '80' } },
    })
  })

  it('puts the messages of a refused save on their fields', async () => {
    const { slice, set } = make()
    set.mockResolvedValueOnce({ result: 'failed', validations: { 'thing.general.port': 'No.' } })
    await slice.load()
    expect(await slice.save()).toBe(false)
    expect(slice.validations).toEqual({ 'general.port': 'No.' })
  })

  it('holds a save that fails a rule, unless the firewall checks the form too', async () => {
    const alone = make()
    await alone.slice.load()
    alone.slice.form!['general.port'] = '500'
    expect(await alone.slice.save()).toBe(false)
    expect(alone.set).not.toHaveBeenCalled()

    const checked = make(async () => ({ result: 'ok' }))
    await checked.slice.load()
    checked.slice.form!['general.port'] = '500'
    expect(await checked.slice.save()).toBe(true)
  })
})

describe('toggleSlice', () => {
  const make = (answer: unknown) => {
    const reload = vi.fn(async () => {})
    const post = vi.fn(async () => answer)
    const toggle = toggleSlice({
      post,
      failed: {
        enable: (name) => text(`Could not enable ${name}.`),
        disable: (name) => text(`Could not disable ${name}.`),
      },
      reload,
    })
    return { toggle, post, reload }
  }

  it('posts the change and reloads the list', async () => {
    const { toggle, post, reload } = make({ result: 'Enabled' })
    expect(await toggle.run('u1', true, 'sshd')).toBe(true)
    expect(post).toHaveBeenCalledExactlyOnceWith('u1', true)
    expect(reload).toHaveBeenCalledOnce()
  })

  it('names the record when the firewall refuses', async () => {
    const { toggle, reload } = make({ result: 'failed' })
    expect(await toggle.run('u1', false, 'sshd')).toBe(false)
    expect(toggle.error).toEqual([text('Could not disable sshd.')])
    expect(reload).not.toHaveBeenCalled()
  })
})
