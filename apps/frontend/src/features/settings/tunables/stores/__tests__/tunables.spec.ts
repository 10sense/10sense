import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { rendered, rendersAs } from '@/tests/messages'
import defaultItem from '@/tests/fixtures/settings/core-tunables-get_item.json'
import defaultRows from '@/tests/fixtures/settings/core-tunables-search_item.json'
import configuredItem from '@/tests/fixtures/settings/core-tunables-configured-get_item.handmade.json'
import mixedRows from '@/tests/fixtures/settings/core-tunables-configured-search_item.handmade.json'
import { isSystemDefault, typeOf, useTunablesStore } from '../tunables'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))

const emit = vi.spyOn(bus, 'emit')
// A response that its schema rejects is logged.
const logError = vi.spyOn(console, 'error')

/** md5 of "net.inet.tcp.drop_synfin", as upstream makes the ids of its defaults. */
const defaultId = '0add3c58db981d0d24d5d4ab322e3695'
const configuredId = '3a8f2f0e-6d1c-4b0e-9a55-0f6a2f7c1b11'
const blankItem = { sysctl: { tunable: '', value: '', descr: '', default_value: '', type: '' } }

const forbidden = () =>
  new AxiosError('403', '403', undefined, undefined, { status: 403, data: {} } as AxiosResponse)

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

let store: ReturnType<typeof useTunablesStore>
beforeEach(() => {
  setActivePinia(createPinia())
  emit.mockClear()
  logError.mockReset()
  vi.mocked(getJson).mockReset().mockResolvedValue(configuredItem)
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  vi.mocked(postSearch).mockReset().mockResolvedValue(mixedRows)
  store = useTunablesStore()
})
afterEach(() => logError.mockReset())

describe('tunables list', () => {
  it('loads every row of a captured answer, sorted by name', async () => {
    vi.mocked(postSearch).mockResolvedValue(defaultRows)
    await store.list.load()

    expect(postSearch).toHaveBeenCalledExactlyOnceWith('/core/tunables/search_item')
    expect(store.list.error).toBeNull()
    expect(store.list.rows).toHaveLength(defaultRows.total)
    const names = store.list.rows.map(({ tunable }) => tunable)
    expect(names.slice(0, 2)).toEqual(['debug.kassert.warn_only', 'hw.ixl.enable_head_writeback'])
    expect(names[names.length - 1]).toBe('vm.numa.disabled')
  })

  it('shows the default as the value of a tunable without one', async () => {
    await store.list.load()
    expect(store.list.rows).toEqual([
      {
        id: '9c1b7a52-84f3-4d6e-8d1f-2b6f0c9e7d22',
        tunable: 'kern.randompid',
        value: '1',
        description: 'Random PID modulus',
        isSystemDefault: false,
      },
      {
        id: configuredId,
        tunable: 'net.inet.tcp.tso',
        value: '0',
        description: 'TCP Offload Engine',
        isSystemDefault: false,
      },
      {
        id: defaultId,
        tunable: 'vfs.read_max',
        value: '32',
        description: 'Cluster read-ahead max block count',
        isSystemDefault: true,
      },
    ])
  })

  it.each([
    [new Error('down'), 'Could not load the tunables. The firewall sent an unexpected answer.'],
    [forbidden(), 'Could not load the tunables. The API key lacks the privilege for this action.'],
  ])('says why it could not load, and stops loading: %s', async (error, message) => {
    vi.mocked(postSearch).mockRejectedValue(error)
    await store.list.load()
    expect(rendered(store.list.error)).toBe(message)
    expect(store.list.loading).toBe(false)
  })

  it('reports an unexpected answer', async () => {
    logError.mockImplementation(() => {})
    vi.mocked(postSearch).mockResolvedValue({ rows: [{ uuid: defaultId }] })
    await store.list.load()
    expect(rendered(store.list.error)).toBe(
      'Could not load the tunables. The firewall sent an unexpected answer.'
    )
  })

  it('keeps the newest of two loads', async () => {
    const slow = deferred<unknown>()
    vi.mocked(postSearch).mockReturnValueOnce(slow.promise)
    const first = store.list.load()
    await store.list.load()
    slow.resolve(defaultRows)
    await first
    expect(store.list.rows).toHaveLength(3)
  })
})

describe('what an id and a type say', () => {
  it('takes the hash of a name for a system default', () => {
    expect(isSystemDefault(defaultId)).toBe(true)
    expect(isSystemDefault(configuredId)).toBe(false)
  })

  it.each([
    ['a name', 'net.inet.tcp.tso'],
    ['a digit too few', defaultId.slice(1)],
    ['a digit too many', `${defaultId}0`],
    ['a letter that is not a hex digit', `g${defaultId.slice(1)}`],
  ])('does not take an id that is malformed (%s) for a system default', (_, id) => {
    expect(isSystemDefault(id)).toBe(false)
  })

  it.each([
    ['w', 'runtime'],
    ['t', 'boot_time'],
    ['r', 'read_only'],
    ['', 'environment'],
  ])('reads type "%s" as %s', (type, expected) => {
    expect(typeOf(type)).toBe(expected)
  })
})

describe('tunables editor', () => {
  it('opens a configured tunable', async () => {
    await store.editor.open(configuredId)
    expect(getJson).toHaveBeenCalledWith('/core/tunables/get_item/{uuid}', { uuid: configuredId })
    expect(store.editor.detail).toMatchObject({
      id: configuredId,
      form: {
        tunable: 'net.inet.tcp.tso',
        value: '0',
        descr: 'TCP Offload Engine',
        type: 'w',
        default_value: '1',
      },
    })
  })

  it('opens a system default, from a captured answer', async () => {
    vi.mocked(getJson).mockResolvedValue(defaultItem)
    await store.editor.open(defaultId)
    expect(store.editor.detail).toMatchObject({
      form: { tunable: 'net.inet.tcp.drop_synfin', value: '1' },
    })
  })

  it('starts a new one empty', async () => {
    vi.mocked(getJson).mockResolvedValue(blankItem)
    await store.editor.open()
    expect(getJson).toHaveBeenCalledWith('/core/tunables/get_item')
    expect(store.editor.detail).toMatchObject({
      id: null,
      form: { tunable: '', value: '', descr: '' },
    })
  })

  it('has the firewall check a tunable without saving it', async () => {
    await store.editor.open(configuredId)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'sysctl.tunable': 'Text may not contain spaces or tabs.' },
    })
    expect(await store.editor.verify!({ ...store.editor.detail!.form, tunable: 'a b' })).toEqual({
      tunable: 'Text may not contain spaces or tabs.',
    })
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { sysctl: { tunable: 'a b', value: '0', descr: 'TCP Offload Engine' } },
      { module: 'core', controller: 'tunables', path: 'item', uuid: configuredId }
    )
  })

  it('has the firewall check a system default as a new tunable: its id is no uuid', async () => {
    vi.mocked(getJson).mockResolvedValue(defaultItem)
    await store.editor.open(defaultId)
    await store.editor.verify!({ ...store.editor.detail!.form, value: 'x y' })
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { sysctl: expect.objectContaining({ tunable: 'net.inet.tcp.drop_synfin', value: 'x y' }) },
      { module: 'core', controller: 'tunables', path: 'item' }
    )
  })

  it('says why a tunable could not be loaded', async () => {
    vi.mocked(getJson).mockRejectedValue(forbidden())
    await store.editor.open(configuredId)
    expect(rendered(store.editor.loadError)).toBe(
      'Could not load the tunable. The API key lacks the privilege for this action.'
    )
    expect(store.editor.loading).toBe(false)
  })

  it.each([
    ['a configured tunable', configuredId],
    // The firewall then stores a new entry under an id of its own.
    ['a system default', defaultId],
  ])('saves the fields of %s, reloads the list and marks it pending', async (_, id) => {
    await store.editor.open(id)
    const form = { tunable: 'net.inet.tcp.tso', value: '1', descr: 'TSO' }
    expect(await store.editor.save(form)).toBe(true)

    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/tunables/set_item/{uuid}',
      { sysctl: form },
      { uuid: id }
    )
    expect(postSearch).toHaveBeenCalledTimes(1)
    expect(store.apply.pending).toBe(true)
    expect(store.apply.changes).toContainEqual({
      severity: 'success',
      message: rendersAs('Tunable "net.inet.tcp.tso" saved. Apply changes to activate.'),
    })
  })

  it('creates a tunable', async () => {
    vi.mocked(getJson).mockResolvedValue(blankItem)
    await store.editor.open()
    const form = { tunable: 'kern.maxproc', value: '1000', descr: '' }
    expect(await store.editor.save(form)).toBe(true)

    expect(postJson).toHaveBeenCalledExactlyOnceWith('/core/tunables/add_item', { sysctl: form })
    expect(store.apply.pending).toBe(true)
    expect(store.apply.changes).toContainEqual({
      severity: 'success',
      message: rendersAs('Tunable "kern.maxproc" created. Apply changes to activate.'),
    })
  })

  it('puts the messages of a rejected save on their fields', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'sysctl.tunable': 'Text may not contain spaces or tabs.' },
    })
    await store.editor.open(configuredId)
    expect(await store.editor.save({ ...store.editor.detail!.form, tunable: 'a b' })).toBe(false)
    expect(store.editor.validations).toEqual({ tunable: 'Text may not contain spaces or tabs.' })
    expect(store.editor.saveError).toBeNull()
    expect(store.apply.pending).toBe(false)
  })

  it('shows a rejection without a field as a general error', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'failed' })
    await store.editor.open(configuredId)
    expect(await store.editor.save(store.editor.detail!.form)).toBe(false)
    expect(rendered(store.editor.saveError)).toBe('The firewall did not save the tunable.')
  })

  it('says why a save failed, and stops saving', async () => {
    vi.mocked(postJson).mockRejectedValue(new Error('down'))
    await store.editor.open(configuredId)
    expect(await store.editor.save(store.editor.detail!.form)).toBe(false)
    expect(rendered(store.editor.saveError)).toBe(
      'Could not save the tunable. The firewall sent an unexpected answer.'
    )
    expect(store.editor.saving).toBe(false)
    expect(store.apply.pending).toBe(false)
  })
})

describe('tunables removal', () => {
  it('removes a tunable, reloads the list and marks it pending', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    expect(await store.removal.run(configuredId, 'net.inet.tcp.tso')).toBe(true)

    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/tunables/del_item/{uuid}',
      {},
      { uuid: configuredId }
    )
    expect(postSearch).toHaveBeenCalledTimes(1)
    expect(store.apply.pending).toBe(true)
    expect(store.apply.changes).toContainEqual({
      severity: 'success',
      message: rendersAs('Tunable "net.inet.tcp.tso" removed. Apply changes to activate.'),
    })
  })

  it.each([
    ['refused', async () => ({ result: 'not found' }), ''],
    ['failed', () => Promise.reject(new Error('down')), ' The firewall sent an unexpected answer.'],
  ])('says that it was %s', async (_, answer, reason) => {
    vi.mocked(postJson).mockImplementation(answer)
    expect(await store.removal.run(configuredId, 'net.inet.tcp.tso')).toBe(false)
    expect(rendered(store.removal.error)).toBe(
      `Could not remove the tunable "net.inet.tcp.tso".${reason}`
    )
    expect(store.apply.pending).toBe(false)
  })
})

describe('tunables apply', () => {
  it('reconfigures and reloads the list, as the defaults show the values in use', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
    store.apply.mark()
    await store.apply.apply()
    expect(postJson).toHaveBeenCalledExactlyOnceWith('/core/tunables/reconfigure', {}, undefined, {
      timeout: 120_000,
    })
    expect(store.apply.pending).toBe(false)
    expect(postSearch).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['refused', async () => ({ status: 'failed' })],
    ['failed', () => Promise.reject(new Error('down'))],
  ])('stays pending when it was %s', async (_, answer) => {
    vi.mocked(postJson).mockImplementation(answer)
    store.apply.mark()
    await store.apply.apply()
    expect(store.apply.pending).toBe(true)
    expect(store.apply.error).not.toBeNull()
  })
})
