import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { AxiosError, type AxiosResponse } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { ZodError } from 'zod'
import { msg, type Message } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { httpError } from '@/tests/apiErrors'
import { rendered, rendersAs } from '@/tests/messages'
import { applySlice, saveOutcome, settingsFormSlice, type SettingsFormOptions } from '..'

// The messages borrow the routing keys: the slice does not care which they are.
const LOAD_FAILED = 'Could not load the routes.'
const SAVE_FAILED = 'Could not save the route.'
const REJECTED = 'The firewall did not save the route.'
const SAVED = 'Route changes applied.'
const UNEXPECTED = 'The firewall sent an unexpected answer.'
const FORBIDDEN = 'The API key lacks the privilege for this action.'

interface Form {
  host: string
  enabled: boolean
}
type Options = { hosts: string[] }
type SliceOptions = SettingsFormOptions<Form, Options>

const loaded = (host: string) => ({ form: { host, enabled: true }, options: { hosts: [host] } })
const forbidden = () =>
  new AxiosError('no', '403', undefined, undefined, { status: 403, data: {} } as AxiosResponse)

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function makeSettings(overrides: Partial<SliceOptions> = {}) {
  return settingsFormSlice<Form, Options>({
    errors: {
      load: msg('routing.routes.errors.load'),
      save: msg('routing.routes.errors.save'),
      rejected: msg('routing.routes.errors.rejected'),
    },
    saved: 'routing.routes.apply.applied',
    id: 'settings:test',
    read: async () => loaded('a'),
    write: async () => ({ saved: true }),
    ...overrides,
  })
}

async function loadedSettings(overrides: Partial<SliceOptions> = {}) {
  const settings = makeSettings(overrides)
  await settings.load()
  return settings
}

let emit = vi.spyOn(bus, 'emit')
beforeEach(() => {
  emit = vi.spyOn(bus, 'emit')
})
afterEach(() => emit.mockRestore())

describe('settingsFormSlice load', () => {
  it('exposes the form and its options', async () => {
    const settings = makeSettings()
    expect(settings.form).toBeNull()
    const loading = settings.load()
    expect(settings.loading).toBe(true)
    await loading
    expect(settings.form).toEqual({ host: 'a', enabled: true })
    expect(settings.options).toEqual({ hosts: ['a'] })
    expect(settings.loading).toBe(false)
    expect(settings.loadError).toBeNull()
  })

  it.each([
    ['an HTTP failure', () => new Error('down'), UNEXPECTED],
    ['a 403', forbidden, FORBIDDEN],
  ])('reports %s and keeps the form', async (_, error, cause) => {
    const read = vi.fn<SliceOptions['read']>()
    read.mockResolvedValueOnce(loaded('a')).mockRejectedValueOnce(error())
    const settings = await loadedSettings({ read })
    await settings.load()
    expect(rendered(settings.loadError)).toBe(`${LOAD_FAILED} ${cause}`)
    expect(settings.form?.host).toBe('a')
    expect(settings.loading).toBe(false)
  })

  // A notice that goes away while the next attempt runs would flicker on every retry.
  it('keeps the error of a failed load until the firewall answers', async () => {
    const next = deferred<ReturnType<typeof loaded>>()
    const read = vi.fn<SliceOptions['read']>()
    read.mockRejectedValueOnce(new Error('down')).mockReturnValueOnce(next.promise)
    const settings = makeSettings({ read })
    await settings.load()
    expect(settings.loadError).not.toBeNull()
    const retry = settings.load()
    expect(settings.loadError).not.toBeNull()
    next.resolve(loaded('a'))
    await retry
    expect(settings.loadError).toBeNull()
  })

  it('keeps its error until the firewall answers, and has none of a save', async () => {
    const next = deferred<ReturnType<typeof loaded>>()
    const read = vi.fn<SliceOptions['read']>()
    read.mockRejectedValueOnce(httpError(403)).mockReturnValueOnce(next.promise)
    const settings = makeSettings({ read, write: () => Promise.reject(httpError(403)) })
    await settings.load()
    const retry = settings.load()
    expect(settings.loadError).not.toBeNull()
    next.resolve(loaded('a'))
    await retry
    expect(settings.loadError).toBeNull()
    await settings.save()
    expect(settings.saveError).not.toBeNull()
    expect(settings.loadError).toBeNull()
  })

  it('lets only the newest load write state', async () => {
    const first = deferred<ReturnType<typeof loaded>>()
    const second = deferred<ReturnType<typeof loaded>>()
    const calls = [first, second]
    const settings = makeSettings({ read: () => calls.shift()!.promise })
    const a = settings.load()
    const b = settings.load()
    second.resolve(loaded('new'))
    await b
    first.reject(new Error('down'))
    await a
    expect(settings.form?.host).toBe('new')
    expect(settings.loadError).toBeNull()
    expect(settings.loading).toBe(false)
  })

  it('clears the errors of an earlier save', async () => {
    const settings = await loadedSettings({
      write: async () => ({ saved: false, validations: { host: 'Bad', other: 'Worse' } }),
    })
    await settings.save()
    await settings.load()
    expect(settings.validations).toEqual({})
    expect(settings.saveError).toBeNull()
  })
})

describe('settingsFormSlice save', () => {
  it('is not blocked by a field that does not apply, and sends it as saved', async () => {
    const write = vi.fn(async () => ({ saved: true }))
    const settings = await loadedSettings({
      write,
      check: (form, skip = []): Record<string, Message> =>
        form.host === 'bad' && !skip.includes('host')
          ? { host: msg('routing.routes.errors.rejected') }
          : {},
    })
    settings.form!.host = 'bad'
    expect(await settings.save()).toBe(false)
    expect(write).not.toHaveBeenCalled()
    expect(await settings.save(['host'])).toBe(true)
    expect(write).toHaveBeenCalledWith({ host: 'a', enabled: true })
    expect(settings.form).toEqual(settings.saved)
  })

  it('writes the edited form, then applies it', async () => {
    const order: string[] = []
    const settings = await loadedSettings({
      write: async (form) => {
        order.push(`set ${form.host}`)
        return { saved: true }
      },
      reconfigure: async () => {
        order.push('reconfigure')
        return { status: 'ok' }
      },
    })
    settings.form!.host = 'edited'
    expect(await settings.save()).toBe(true)
    expect(order).toEqual(['set edited', 'reconfigure'])
    expect(settings.pending).toBe(false)
    expect(settings.saving).toBe(false)
    expect(emit.mock.calls).toEqual([
      ['system:changed'],
      [
        'notify',
        {
          severity: 'success',
          message: rendersAs(SAVED),
          id: 'settings:test',
        },
      ],
    ])
  })

  it('is done after the write when there is nothing to apply', async () => {
    const settings = await loadedSettings()
    expect(await settings.save()).toBe(true)
    expect(settings.pending).toBe(false)
    expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
      severity: 'success',
      message: rendersAs(SAVED),
      id: 'settings:test',
    })
    await settings.apply()
    expect(emit).toHaveBeenCalledTimes(1)
  })

  it('does not save before the form has loaded', async () => {
    const write = vi.fn<SliceOptions['write']>()
    expect(await makeSettings({ write }).save()).toBe(false)
    expect(write).not.toHaveBeenCalled()
  })

  it('puts validations on their fields and does not apply', async () => {
    const reconfigure = vi.fn()
    const settings = await loadedSettings({
      write: async () => ({ saved: false, validations: { host: 'Not a host.' } }),
      reconfigure,
    })
    expect(await settings.save()).toBe(false)
    expect(settings.validations).toEqual({ host: 'Not a host.' })
    expect(settings.saveError).toBeNull()
    expect(settings.saving).toBe(false)
    expect(reconfigure).not.toHaveBeenCalled()
    expect(emit).not.toHaveBeenCalled()
  })

  it('shows a validation of a field the form lacks as the general error', async () => {
    const settings = await loadedSettings({
      write: async () => ({ saved: false, validations: { host: 'Bad host.', hidden: 'Bad hid.' } }),
    })
    await settings.save()
    expect(settings.validations).toEqual({ host: 'Bad host.' })
    expect(rendered(settings.saveError)).toBe(`${REJECTED} hidden: Bad hid.`)
  })

  it('does not take a member of every object for a field of the form', async () => {
    const settings = await loadedSettings({
      write: async () => ({ saved: false, validations: { constructor: 'Bad.' } }),
    })
    await settings.save()
    expect(settings.validations).toEqual({})
    expect(rendered(settings.saveError)).toBe(`${REJECTED} constructor: Bad.`)
  })

  it('clears the error of a failed reload', async () => {
    const read = vi.fn<SliceOptions['read']>()
    read.mockResolvedValueOnce(loaded('a')).mockRejectedValue(new Error('down'))
    const write = vi.fn<SliceOptions['write']>()
    write.mockResolvedValueOnce({ saved: false }).mockResolvedValueOnce({ saved: true })
    const settings = await loadedSettings({ read, write })
    await settings.load()
    await settings.save()
    expect(settings.loadError).not.toBeNull()
    await settings.save()
    expect(settings.loadError).toBeNull()
  })

  it('shows messages without a field, and a refusal without any, as the general error', async () => {
    const write = vi.fn<SliceOptions['write']>()
    write.mockResolvedValueOnce({ saved: false, messages: ['Bad mirror.', 'Bad key.'] })
    write.mockResolvedValueOnce({ saved: false })
    const settings = await loadedSettings({ write })
    await settings.save()
    expect(rendered(settings.saveError)).toBe(`${REJECTED} Bad mirror. Bad key.`)
    await settings.save()
    expect(rendered(settings.saveError)).toBe(REJECTED)
  })

  it.each([
    ['an HTTP failure', () => new Error('down'), UNEXPECTED],
    ['a 403', forbidden, FORBIDDEN],
  ])('reports %s and keeps the edits', async (_, error, cause) => {
    const settings = await loadedSettings({
      write: async () => {
        throw error()
      },
    })
    settings.form!.host = 'edited'
    expect(await settings.save()).toBe(false)
    expect(rendered(settings.saveError)).toBe(`${SAVE_FAILED} ${cause}`)
    expect(settings.form?.host).toBe('edited')
    expect(settings.saving).toBe(false)
  })

  it('clears the errors of the save before', async () => {
    const write = vi.fn<SliceOptions['write']>()
    write.mockResolvedValueOnce({ saved: false, validations: { host: 'Bad', hidden: 'Bad' } })
    write.mockResolvedValueOnce({ saved: true })
    const settings = await loadedSettings({ write })
    await settings.save()
    await settings.save()
    expect(settings.validations).toEqual({})
    expect(settings.saveError).toBeNull()
  })

  it('ignores a second save while the first runs', async () => {
    const answer = deferred<{ saved: boolean }>()
    const write = vi.fn<SliceOptions['write']>(() => answer.promise)
    const settings = await loadedSettings({ write })
    const first = settings.save()
    expect(settings.saving).toBe(true)
    expect(await settings.save()).toBe(false)
    answer.resolve({ saved: true })
    expect(await first).toBe(true)
    expect(write).toHaveBeenCalledTimes(1)
  })
})

describe('settingsFormSlice load and save at once', () => {
  /** A loaded form that is reloading; `reload` answers the reload. */
  async function reloading(overrides: Partial<SliceOptions> = {}) {
    const reload = deferred<ReturnType<typeof loaded>>()
    const read = vi.fn<SliceOptions['read']>()
    read.mockResolvedValueOnce(loaded('a')).mockReturnValueOnce(reload.promise)
    const settings = await loadedSettings({ read, ...overrides })
    const done = settings.load()
    settings.form!.host = 'edited'
    return { settings, reload, done, read }
  }

  it('drops a slow load that ends after a save', async () => {
    const { settings, reload, done } = await reloading()
    await settings.save()
    reload.resolve(loaded('stale'))
    await done
    expect(settings.form?.host).toBe('edited')
    expect(settings.loading).toBe(false)
  })

  it('drops a slow load that ends during a save', async () => {
    const answer = deferred<{ saved: boolean }>()
    const { settings, reload, done } = await reloading({ write: () => answer.promise })
    const save = settings.save()
    reload.resolve(loaded('stale'))
    await done
    expect(settings.form?.host).toBe('edited')
    answer.resolve({ saved: true })
    await save
    expect(settings.form?.host).toBe('edited')
  })

  it('does not load during a save, whose values it could miss', async () => {
    const answer = deferred<{ saved: boolean }>()
    const read = vi.fn(async () => loaded('a'))
    const settings = await loadedSettings({ read, write: () => answer.promise })
    settings.form!.host = 'edited'
    const save = settings.save()
    await settings.load()
    expect(read).toHaveBeenCalledTimes(1)
    expect(settings.form?.host).toBe('edited')
    answer.resolve({ saved: true })
    await save
    await settings.load()
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('shows the error of a save that fails during a reload', async () => {
    const { settings, reload, done } = await reloading({
      write: async () => {
        throw new Error('down')
      },
    })
    await settings.save()
    expect(settings.saving).toBe(false)
    reload.resolve(loaded('stale'))
    await done
    expect(rendered(settings.saveError)).toBe(`${SAVE_FAILED} ${UNEXPECTED}`)
    expect(settings.form?.host).toBe('edited')
  })
})

describe('settingsFormSlice saved but not applied', () => {
  it.each([
    ['answers another status', async () => ({ status: 'failed' }), '"failed"'],
    ['fails', () => Promise.reject(forbidden()), FORBIDDEN],
  ])('is pending when the reconfigure %s', async (_, reconfigure, error) => {
    const settings = await loadedSettings({ reconfigure })
    expect(await settings.save()).toBe(true)
    expect(settings.pending).toBe(true)
    expect(rendered(settings.applyError)).toContain(error)
    // The form shows `applyError` while it holds; a toast would stay after it.
    // So it is one only when no form is there (see actionFailures).
    expect(emit).not.toHaveBeenCalledWith('notify', expect.anything())
    expect(emit).toHaveBeenCalledWith('action:failed', {
      action: settings,
      message: settings.applyError,
    })
    expect(settings.saveError).toBeNull()
    expect(settings.saving).toBe(false)
    expect(settings.applying).toBe(false)
  })

  it('is not pending while a first reconfigure runs', async () => {
    const answer = deferred<unknown>()
    const settings = await loadedSettings({ reconfigure: () => answer.promise })
    const save = settings.save()
    await vi.waitFor(() => expect(settings.applying).toBe(true))
    expect(settings.pending).toBe(false)
    expect(settings.saving).toBe(true)
    answer.resolve({ status: 'ok' })
    await save
    expect(settings.pending).toBe(false)
  })

  /** Saved, with the reconfigure failed; later ones answer `status`. */
  async function unapplied(overrides: Partial<SliceOptions> = {}) {
    const write = vi.fn<SliceOptions['write']>().mockResolvedValue({ saved: true })
    const reconfigure = vi.fn<() => Promise<unknown>>().mockResolvedValue({ status: 'ok' })
    reconfigure.mockRejectedValueOnce(new Error('down'))
    const settings = await loadedSettings({ write, reconfigure, ...overrides })
    await settings.save()
    expect(settings.pending).toBe(true)
    return { settings, write, reconfigure }
  }

  it('is remembered after a reload of the page', async () => {
    await unapplied()
    await nextTick()
    setActivePinia(createPinia())
    const reloaded = makeSettings({ reconfigure: async () => ({ status: 'ok' }) })
    expect(reloaded.pending).toBe(true)
    await reloaded.apply()
    expect(reloaded.pending).toBe(false)
  })

  it('retries only the reconfigure', async () => {
    const { settings, write, reconfigure } = await unapplied()
    await settings.apply()
    expect(write).toHaveBeenCalledTimes(1)
    expect(reconfigure).toHaveBeenCalledTimes(2)
    expect(settings.pending).toBe(false)
    expect(settings.applyError).toBeNull()
    const notified = emit.mock.calls.filter(([name]) => name === 'notify')
    expect(notified).toEqual([
      ['notify', { severity: 'success', message: rendersAs(SAVED), id: 'settings:test' }],
    ])
  })

  it('stays pending when the retry fails', async () => {
    const { settings, reconfigure } = await unapplied()
    reconfigure.mockRejectedValueOnce(new Error('down'))
    await settings.apply()
    expect(settings.pending).toBe(true)
    expect(rendered(settings.applyError)).toContain(UNEXPECTED)
    expect(emit).not.toHaveBeenCalledWith('notify', expect.anything())
  })

  it('stays pending through rejected and failed saves, and a reload', async () => {
    const { settings, write } = await unapplied()
    write.mockResolvedValueOnce({ saved: false, validations: { host: 'Bad' } })
    await settings.save()
    expect(settings.pending).toBe(true)
    write.mockRejectedValueOnce(new Error('down'))
    await settings.save()
    expect(settings.pending).toBe(true)
    await settings.load()
    expect(settings.pending).toBe(true)
    expect(settings.applyError).not.toBeNull()
  })

  it('is cleared by the next save that applies', async () => {
    const { settings } = await unapplied()
    await settings.save()
    expect(settings.pending).toBe(false)
  })

  it('does not retry during a save, which would apply the old settings', async () => {
    const { settings, write, reconfigure } = await unapplied()
    const answer = deferred<{ saved: boolean }>()
    write.mockReturnValueOnce(answer.promise)
    const save = settings.save()
    await settings.apply()
    expect(reconfigure).toHaveBeenCalledTimes(1)
    answer.resolve({ saved: true })
    await save
    expect(reconfigure).toHaveBeenCalledTimes(2)
  })

  it('does not save during a retry, which might miss the new settings', async () => {
    const { settings, write, reconfigure } = await unapplied()
    const answer = deferred<unknown>()
    reconfigure.mockReturnValueOnce(answer.promise)
    const retry = settings.apply()
    expect(settings.applying).toBe(true)
    expect(await settings.save()).toBe(false)
    expect(write).toHaveBeenCalledTimes(1)
    answer.resolve({ status: 'ok' })
    await retry
    expect(await settings.save()).toBe(true)
  })

  it('settles what another reconfigure has activated, without a request', async () => {
    const { settings, reconfigure } = await unapplied()
    expect(settings.pending).toBe(true)
    settings.settle()
    expect(settings.pending).toBe(false)
    expect(settings.applyError).toBeNull()
    expect(reconfigure).toHaveBeenCalledTimes(1)
  })

  it('has nothing to settle without a reconfigure', async () => {
    const settings = await loadedSettings()
    settings.settle()
    expect(settings.pending).toBe(false)
  })
})

describe('saveOutcome', () => {
  it('reads the standard set response', () => {
    expect(saveOutcome({ result: 'saved' }, 'syslog.general')).toMatchObject({ saved: true })
    expect(
      saveOutcome(
        {
          result: 'failed',
          validations: { 'syslog.general.maxfiles': ['Bad.', 'Low.'], 'syslog.other': 'Odd.' },
        },
        'syslog.general'
      )
    ).toEqual({ saved: false, validations: { maxfiles: 'Bad. Low.', 'syslog.other': 'Odd.' } })
  })

  it('throws on any other response', () => {
    expect(() => saveOutcome({ status: 'ok' }, 'x')).toThrow(ZodError)
  })
})

describe('settingsFormSlice verify', () => {
  const notFound = () =>
    new AxiosError('no', '404', undefined, undefined, { status: 404, data: {} } as AxiosResponse)

  it('is absent without a request', async () => {
    expect((await loadedSettings()).verify).toBeUndefined()
  })

  it('posts the form and returns the messages of its fields, without the model path', async () => {
    const verify = vi.fn(async () => ({
      result: 'failed',
      validations: { 'general.host': ['Invalid host.', 'Too long.'], 'general.other': 'Not ours.' },
    }))
    const settings = await loadedSettings({ verify, prefix: 'general' })
    const form = { host: 'x', enabled: true }
    expect(await settings.verify!(form)).toEqual({ host: 'Invalid host. Too long.' })
    expect(verify).toHaveBeenCalledExactlyOnceWith(form)
  })

  it('has no messages when the firewall accepts the form', async () => {
    const settings = await loadedSettings({ verify: async () => ({ result: 'ok' }) })
    expect(await settings.verify!({ host: 'x', enabled: true })).toEqual({})
  })

  it('saves nothing, applies nothing and leaves nothing pending', async () => {
    const write = vi.fn(async () => ({ saved: true }))
    const reconfigure = vi.fn(async () => ({ status: 'ok' }))
    const settings = await loadedSettings({
      verify: async () => ({ result: 'ok' }),
      write,
      reconfigure,
    })
    await settings.verify!({ host: 'x', enabled: true })
    expect(write).not.toHaveBeenCalled()
    expect(reconfigure).not.toHaveBeenCalled()
    expect(settings.pending).toBe(false)
    expect(settings.saved).toEqual({ host: 'a', enabled: true })
  })

  it('cannot check when the request fails', async () => {
    const settings = await loadedSettings({
      verify: async () => {
        throw forbidden()
      },
    })
    expect(await settings.verify!({ host: 'x', enabled: true })).toBeNull()
    expect(settings.verify).toBeDefined()
  })

  it('stops asking a firewall without the plugin', async () => {
    const settings = await loadedSettings({
      verify: async () => {
        throw notFound()
      },
    })
    expect(await settings.verify!({ host: 'x', enabled: true })).toBeNull()
    expect(settings.verify).toBeUndefined()
  })
})

describe('settingsFormSlice with a source to apply', () => {
  it('lists the save in the source and notifies it when the form does not apply itself', async () => {
    const apply = applySlice({
      applied: 'routing.routes.apply.applied',
      id: 'apply:test',
      run: async () => ({ status: 'ok' }),
    })
    const settings = await loadedSettings({ apply })
    expect(await settings.save()).toBe(true)
    expect(apply.pending).toBe(true)
    const saved = { severity: 'success', message: rendersAs(SAVED), id: 'settings:test' }
    expect(apply.changes).toEqual([saved])
    expect(emit.mock.calls).toEqual([['notify', saved]])
  })
})

describe('settingsFormSlice ensureLoaded', () => {
  it('loads a form that has not loaded', async () => {
    const read = vi.fn(async () => loaded('a'))
    const settings = makeSettings({ read })
    await settings.ensureLoaded()
    expect(settings.saved?.host).toBe('a')
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('joins a first load that is running: no second request, and it waits for the settings', async () => {
    const answer = deferred<ReturnType<typeof loaded>>()
    const read = vi.fn(() => answer.promise)
    const settings = makeSettings({ read })
    void settings.load()
    const ensured = settings.ensureLoaded().then(() => settings.saved?.host)
    expect(read).toHaveBeenCalledTimes(1)
    answer.resolve(loaded('a'))
    expect(await ensured).toBe('a')
  })

  it('does nothing once the form has loaded, also while it reloads', async () => {
    const reload = deferred<ReturnType<typeof loaded>>()
    const read = vi.fn<SliceOptions['read']>()
    read.mockResolvedValueOnce(loaded('a')).mockReturnValueOnce(reload.promise)
    const settings = await loadedSettings({ read })
    await settings.ensureLoaded()
    expect(read).toHaveBeenCalledTimes(1)
    const reloading = settings.load()
    await settings.ensureLoaded()
    expect(read).toHaveBeenCalledTimes(2)
    reload.resolve(loaded('b'))
    await reloading
  })

  it('does nothing after a save, which leaves what the firewall holds', async () => {
    const read = vi.fn<SliceOptions['read']>()
    read.mockResolvedValueOnce(loaded('a')).mockRejectedValueOnce(httpError(500))
    const settings = await loadedSettings({ read })
    await settings.load()
    expect(settings.loadError).not.toBeNull()
    settings.form!.host = 'edited'
    expect(await settings.save()).toBe(true)
    await settings.ensureLoaded()
    expect(read).toHaveBeenCalledTimes(2)
    expect(settings.form?.host).toBe('edited')
  })

  it('loads again after a first load that failed', async () => {
    const read = vi.fn<SliceOptions['read']>()
    read.mockRejectedValueOnce(httpError(500)).mockResolvedValue(loaded('a'))
    const settings = makeSettings({ read })
    await settings.ensureLoaded()
    expect(settings.loadError).not.toBeNull()
    await settings.ensureLoaded()
    expect(settings.loadError).toBeNull()
    expect(settings.saved?.host).toBe('a')
  })

  it('loads again after a reload that failed and kept the old values', async () => {
    const read = vi.fn<SliceOptions['read']>()
    read
      .mockResolvedValueOnce(loaded('a'))
      .mockRejectedValueOnce(httpError(500))
      .mockResolvedValue(loaded('b'))
    const settings = await loadedSettings({ read })
    await settings.load()
    expect(settings.saved?.host).toBe('a')
    await settings.ensureLoaded()
    expect(read).toHaveBeenCalledTimes(3)
    expect(settings.loadError).toBeNull()
    expect(settings.saved?.host).toBe('b')
  })

  it('does not load during a save, whose values it could miss', async () => {
    const answer = deferred<{ saved: boolean }>()
    const read = vi.fn<SliceOptions['read']>()
    read.mockResolvedValueOnce(loaded('a')).mockRejectedValueOnce(httpError(500))
    const settings = await loadedSettings({ read, write: () => answer.promise })
    await settings.load()
    const save = settings.save()
    await settings.ensureLoaded()
    expect(read).toHaveBeenCalledTimes(2)
    answer.resolve({ saved: true })
    await save
  })

  it('keeps the error of a failed reload through a save that fails', async () => {
    const read = vi.fn<SliceOptions['read']>()
    read.mockResolvedValueOnce(loaded('a')).mockRejectedValueOnce(httpError(500))
    const settings = await loadedSettings({
      read,
      write: async () => {
        throw new Error('down')
      },
    })
    await settings.load()
    expect(await settings.save()).toBe(false)
    expect(rendered(settings.loadError)).toContain(LOAD_FAILED)
    expect(rendered(settings.saveError)).toContain(SAVE_FAILED)
  })
})
