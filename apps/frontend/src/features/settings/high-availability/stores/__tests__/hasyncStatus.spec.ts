import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'
import { rendered, rendersAs } from '@/tests/messages'
import servicesCapture from '@/tests/fixtures/settings/core-hasync_status-services.json'
import versionCapture from '@/tests/fixtures/settings/core-hasync_status-version.json'
import servicesFixture from '@/tests/fixtures/settings/core-hasync_status-services.handmade.json'
import versionFixture from '@/tests/fixtures/settings/core-hasync_status-version.handmade.json'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import {
  ActionAnswerSchema,
  ServicesAnswerSchema,
  VersionAnswerSchema,
} from '@shared/zod/settings/high-availability/status.dto'
import { useHasyncStatusStore, type Command } from '../status'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

let answers: Record<string, () => unknown>
const toasts: unknown[] = []
const onNotify = (notification: unknown) => void toasts.push(notification)

beforeEach(() => {
  setActivePinia(createPinia())
  answers = {
    '/core/hasync_status/version': () => versionFixture,
    '/core/hasync_status/services': () => servicesFixture,
  }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => answers[path]!())
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok', response: 'done' })
  toasts.length = 0
  bus.on('notify', onNotify)
})
afterEach(() => bus.off('notify', onNotify))

const httpError = (status: number, data: unknown = {}) =>
  new AxiosError('failed', 'ERR', undefined, undefined, {
    status,
    data,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

const requested = () => vi.mocked(getJson).mock.calls.map(([path]) => path)

/** A loaded store, and the service of the fixture with that name and instance. */
async function loaded() {
  const store = useHasyncStatusStore()
  await store.load()
  const service = (name: string, instance = '') =>
    store.services.rows.find((row) => row.name === name && row.instance === instance)!
  return { store, service }
}

describe('hasync status schemas', () => {
  it('parse the captured answers of a firewall without a peer', () => {
    expect(VersionAnswerSchema.parse(versionCapture)).toEqual({ response: false })
    expect(ServicesAnswerSchema.parse(servicesCapture).rows).toEqual([])
  })

  it('parse the answers made by hand (unverified: no peer was available)', () => {
    expect(VersionAnswerSchema.parse(versionFixture).response).toMatchObject({
      firmware: { version: '26.1.2', _my_version: '26.1.2' },
    })
    expect(ServicesAnswerSchema.parse(servicesFixture).rows).toHaveLength(7)
    expect(ActionAnswerSchema.parse({ status: 'ok', count: 3 })).toMatchObject({ status: 'ok' })
  })

  it('read an answer without a response as no answer, and refuse an unknown one', () => {
    expect(VersionAnswerSchema.parse({ status: 'error', message: 'x' })).toEqual({})
    expect(() => VersionAnswerSchema.parse({ response: { firmware: {} } })).toThrow()
  })
})

describe('hasync status: loading', () => {
  it('knows nothing until the backup firewall has been asked', () => {
    expect(useHasyncStatusStore().connection).toBe('unknown')
  })

  it('reads the versions and the services', async () => {
    const { store } = await loaded()
    expect(store.connection).toBe('connected')
    expect(store.peer).toEqual({ firmware: '26.1.2', base: '26.1', kernel: '26.1', differs: false })
    // Services that are locked or cannot be checked cannot be stopped: the peer's web GUI answers us.
    expect(
      store.services.rows.map(({ name, running, canStop }) => [name, running, canStop])
    ).toEqual([
      ['unbound', true, true],
      ['kea', false, true],
      ['openvpn', true, true],
      ['openvpn', false, true],
      ['pf', true, false],
      ['dpinger', true, false],
      ['webgui', true, false],
    ])
  })

  it('waits longer than the firewall does for the backup firewall (configd: 120 s)', async () => {
    await loaded()
    const timeouts = vi.mocked(getJson).mock.calls.map(([, , , options]) => options?.timeout ?? 0)
    expect(timeouts).toHaveLength(2)
    expect(Math.min(...timeouts)).toBeGreaterThan(130_000)
  })

  it('says unreachable when the backup firewall did not answer, and asks for no services', async () => {
    answers['/core/hasync_status/version'] = () => versionCapture
    const { store } = await loaded()
    expect(store.connection).toBe('unreachable')
    expect(store.peer).toBeNull()
    expect(store.services.rows).toEqual([])
    expect(requested()).toEqual(['/core/hasync_status/version'])
    expect(store.loadError).toBeNull()
  })

  it('says whether the peer has no services once it answered, and through a reload', async () => {
    const store = useHasyncStatusStore()
    expect(store.empty).toBeNull()
    answers['/core/hasync_status/services'] = () => servicesCapture
    const first = store.load()
    expect(store.empty).toBeNull()
    await first
    expect(store.empty).toBe(true)

    answers['/core/hasync_status/services'] = () => servicesFixture
    const reload = store.load()
    expect(store.empty).toBe(true)
    await reload
    expect(store.empty).toBe(false)
  })

  it('does not know whether a peer has no services that was unreachable before', async () => {
    answers['/core/hasync_status/version'] = () => versionCapture
    const { store } = await loaded()
    expect(store.empty).toBeNull()
    answers['/core/hasync_status/version'] = () => versionFixture
    let answer!: (value: unknown) => void
    answers['/core/hasync_status/services'] = () => new Promise((resolve) => (answer = resolve))
    const reload = store.load()
    await vi.waitFor(() => expect(store.connection).toBe('connected'))
    expect(store.empty).toBeNull()
    await vi.waitFor(() => expect(answer).toBeDefined())
    answer(servicesCapture)
    await reload
    expect(store.empty).toBe(true)
  })

  it('says unreachable when the script reports an error', async () => {
    answers['/core/hasync_status/version'] = () => ({ status: 'error', message: 'refused' })
    const { store } = await loaded()
    expect(store.connection).toBe('unreachable')
  })

  it('does not say unreachable when the request failed', async () => {
    answers['/core/hasync_status/version'] = () => {
      throw httpError(500)
    }
    const { store } = await loaded()
    expect(store.connection).toBe('unknown')
    expect(rendered(store.loadError)).toBe(
      'Could not load the versions of the backup firewall. The firewall reported an error (HTTP 500).'
    )
  })

  it('keeps what it knew when a later request fails', async () => {
    const { store } = await loaded()
    answers['/core/hasync_status/version'] = () => {
      throw httpError(403)
    }
    await store.load()
    expect(store.connection).toBe('connected')
    expect(store.services.rows).toHaveLength(7)
    expect(store.loadError).toEqual(
      rendersAs(
        'Could not load the versions of the backup firewall. The API key lacks the privilege for this action.'
      )
    )
  })

  it('says that the services could not be loaded', async () => {
    answers['/core/hasync_status/services'] = () => {
      throw httpError(500)
    }
    const { store } = await loaded()
    expect(store.connection).toBe('connected')
    expect(rendered(store.loadError)).toContain(
      'Could not load the services of the backup firewall.'
    )
  })

  it('notices that the backup firewall went away', async () => {
    const { store } = await loaded()
    answers['/core/hasync_status/version'] = () => versionCapture
    await store.load()
    expect(store.connection).toBe('unreachable')
    expect(store.services.rows).toEqual([])
  })

  it('has no services to report: connected, with an empty list', async () => {
    answers['/core/hasync_status/services'] = () => servicesCapture
    const { store } = await loaded()
    expect(store.connection).toBe('connected')
    expect(store.services.rows).toEqual([])
    expect(store.loadError).toBeNull()
  })

  it('flags a different firmware version, and none when this one is not known', async () => {
    answers['/core/hasync_status/version'] = () => ({
      response: {
        ...versionFixture.response,
        firmware: { version: '26.1.1', _my_version: '26.1.2' },
      },
    })
    expect((await loaded()).store.peer?.differs).toBe(true)

    setActivePinia(createPinia())
    answers['/core/hasync_status/version'] = () => ({
      response: { ...versionFixture.response, firmware: { version: '26.1.1' } },
    })
    expect((await loaded()).store.peer?.differs).toBe(false)
  })

  it('does not let a slow load overwrite a newer one', async () => {
    let answerFirst!: (value: unknown) => void
    const store = useHasyncStatusStore()
    await store.load()
    vi.mocked(getJson).mockImplementationOnce(
      () => new Promise((resolve) => (answerFirst = resolve))
    )
    const first = store.services.load()
    await vi.waitFor(() => expect(getJson).toHaveBeenCalledTimes(3))
    answers['/core/hasync_status/services'] = () => ({
      rows: [{ name: 'newer', status: true }],
    })
    await store.services.load()
    answerFirst({ rows: [{ name: 'older', status: true }] })
    await first
    expect(store.services.rows.map(({ name }) => name)).toEqual(['newer'])
  })
})

describe('hasync status: service keys', () => {
  it('make one key from the name and the instance, and keep the keys apart', async () => {
    answers['/core/hasync_status/services'] = () => ({
      rows: [
        { name: 'a_b', status: true },
        { name: 'a', id: 'b', status: true },
        { name: 'a', id: 7, status: false },
        { name: 'a_b', status: true },
      ],
    })
    const { store } = await loaded()
    expect(store.services.rows.map(({ key }) => key)).toEqual(['a_b', 'a_b~2', 'a_7', 'a_b~3'])
    expect(store.services.rows[2]).toMatchObject({ instance: '7', running: false })
  })

  it('decode the escaped description that upstream sends for some services', async () => {
    const { service } = await loaded()
    expect(service('openvpn', '2').description).toBe('Road & Warrior')
  })

  it('use the name for a service without a description', async () => {
    answers['/core/hasync_status/services'] = () => ({
      rows: [{ name: 'a', description: '', status: true }],
    })
    expect((await loaded()).store.services.rows[0]?.description).toBe('a')
  })
})

describe('hasync status: actions', () => {
  const act = (store: ReturnType<typeof useHasyncStatusStore>, command: Command) => {
    return store.act.run(command)
  }

  it.each([
    ['start', 'kea', '', '/core/hasync_status/start/{service}', { service: 'kea' }],
    ['stop', 'unbound', '', '/core/hasync_status/stop/{service}', { service: 'unbound' }],
    [
      'restart',
      'openvpn',
      '1',
      '/core/hasync_status/restart/{service}/{service_id}',
      { service: 'openvpn', service_id: '1' },
    ],
  ] as const)(
    '%s posts to the service, and to its instance if it has one',
    async (action, name, instance, path, params) => {
      const { store, service } = await loaded()
      await act(store, { action, service: service(name, instance) })
      expect(postJson).toHaveBeenCalledWith(path, {}, params, { timeout: 600_000 })
    }
  )

  it('hands the instance to the path parameters as it is; fillPath builds the segment (api.spec)', async () => {
    const { store, service } = await loaded()
    await act(store, { action: 'restart', service: service('dpinger', ':watcher:') })
    expect(vi.mocked(postJson).mock.calls[0]?.[2]).toEqual({
      service: 'dpinger',
      service_id: ':watcher:',
    })
  })

  it('restarts all with the long timeout', async () => {
    const { store } = await loaded()
    await act(store, { action: 'restart_all' })
    expect(postJson).toHaveBeenCalledWith('/core/hasync_status/restart_all', {}, undefined, {
      timeout: 600_000,
    })
    expect(toasts).toEqual([
      {
        severity: 'info',
        message: rendersAs(
          'The firewall sent the restarts to the backup firewall. Their results are not reported, so check the list.'
        ),
      },
    ])
  })

  it('reloads the versions, then the services, after it', async () => {
    const { store, service } = await loaded()
    vi.mocked(getJson).mockClear()
    answers['/core/hasync_status/services'] = () => ({
      rows: [{ name: 'kea', description: 'Kea DHCP', status: true }],
    })
    await act(store, { action: 'start', service: service('kea') })
    expect(requested()).toEqual(['/core/hasync_status/version', '/core/hasync_status/services'])
    expect(store.services.rows).toMatchObject([{ name: 'kea', running: true }])
  })

  it('shows the sentence of the backup firewall as it is, decoded once, and not as a success', async () => {
    vi.mocked(postJson).mockResolvedValue({
      status: 'ok',
      response: 'Service `kea&#039; has been started. &amp;lt;',
    })
    const { store, service } = await loaded()
    expect(await act(store, { action: 'start', service: service('kea') })).toBe(true)
    expect(toasts).toEqual([
      { severity: 'info', message: { text: "Service `kea' has been started. &lt;" } },
    ])
  })

  it('shows a refusal that comes with status ok in the same way', async () => {
    vi.mocked(postJson).mockResolvedValue({
      status: 'ok',
      response: "Could not find unknown service `x'",
    })
    const { store, service } = await loaded()
    await act(store, { action: 'start', service: service('kea') })
    expect(toasts).toEqual([
      { severity: 'info', message: { text: "Could not find unknown service `x'" } },
    ])
    expect(store.act.error).toBeNull()
  })

  it('says that the backup firewall did not answer when the answer is false', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'ok', response: false })
    const { store, service } = await loaded()
    expect(await act(store, { action: 'stop', service: service('unbound') })).toBe(false)
    expect(store.act.error).toEqual(
      rendersAs(
        'Could not stop Unbound DNS on the backup firewall. The backup firewall could not be reached.'
      )
    )
    expect(toasts).toEqual([])
  })

  it('is busy while it runs, and refuses a second action', async () => {
    const { store, service } = await loaded()
    let answer!: (value: unknown) => void
    vi.mocked(postJson).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    const first = store.act.run({ action: 'stop', service: service('unbound') })
    expect(store.act.busy).toBe(true)
    expect(store.act.running).toBe('stop:unbound')
    expect(await store.act.run({ action: 'restart_all' })).toBe(false)
    expect(postJson).toHaveBeenCalledTimes(1)
    answer({ status: 'ok', response: 'done' })
    expect(await first).toBe(true)
    expect(store.act.busy).toBe(false)
  })

  it('shows the message of the backup firewall when it refuses', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'error', message: 'Connection refused' })
    const { store, service } = await loaded()
    expect(await act(store, { action: 'stop', service: service('unbound') })).toBe(false)
    expect(store.act.error).toEqual(
      rendersAs('Could not stop Unbound DNS on the backup firewall. Connection refused')
    )
    expect(toasts).toEqual([])
  })

  it('reloads the services after a refusal too', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'error' })
    const { store, service } = await loaded()
    await act(store, { action: 'start', service: service('kea') })
    expect(requested().filter((path) => path.endsWith('services'))).toHaveLength(2)
    expect(store.act.error).toEqual(rendersAs('Could not start Kea DHCP on the backup firewall.'))
  })

  const notKnown =
    'The answer of the backup firewall did not arrive, so it is not known whether the action worked.'

  it.each([
    [
      'the request times out',
      () => vi.mocked(postJson).mockRejectedValue(new AxiosError('timeout', 'ECONNABORTED')),
    ],
    ['the web server answers 504', () => vi.mocked(postJson).mockRejectedValue(httpError(504))],
    [
      'the multi-admin proxy gets no answer',
      () =>
        vi.mocked(postJson).mockRejectedValue(
          httpError(502, {
            code: 'firewall_unreachable',
            errorMessage: 'The firewall could not be reached.',
          })
        ),
    ],
    [
      'the connection drops',
      () => vi.mocked(postJson).mockRejectedValue(new AxiosError('Network Error', 'ERR_NETWORK')),
    ],
    ['the body is empty', () => vi.mocked(postJson).mockResolvedValue('')],
    ['the body is null', () => vi.mocked(postJson).mockResolvedValue(null)],
  ])('is not a failure when %s: the result is not known', async (_, setup) => {
    setup()
    const { store } = await loaded()
    await act(store, { action: 'restart_all' })
    expect(store.act.error).toEqual(rendersAs(notKnown))
  })

  it.each([
    'fetch error. remote host down? (Operation timed out after 60001 milliseconds)',
    'parse error. not well formed',
  ])('is not a failure when the peer says "%s": its words stay beside ours', async (message) => {
    vi.mocked(postJson).mockResolvedValue({ status: 'error', message })
    const { store, service } = await loaded()
    await act(store, { action: 'stop', service: service('unbound') })
    expect(store.act.error).toEqual(rendersAs(`${notKnown} ${message}`))
  })

  it('does not say that anything was loaded again when that failed', async () => {
    vi.mocked(postJson).mockRejectedValue(new AxiosError('timeout', 'ECONNABORTED'))
    const { store } = await loaded()
    answers['/core/hasync_status/version'] = () => {
      throw httpError(500)
    }
    await act(store, { action: 'restart_all' })
    expect(rendered(store.act.error)).not.toContain('loaded again')
    expect(store.loadError).not.toBeNull()
  })

  it('notices that the backup firewall is gone after the action', async () => {
    const { store, service } = await loaded()
    answers['/core/hasync_status/version'] = () => versionCapture
    await act(store, { action: 'restart', service: service('webgui') })
    expect(store.connection).toBe('unreachable')
    expect(store.services.rows).toEqual([])
  })

  it('says a failure of the request is a failure', async () => {
    vi.mocked(postJson).mockRejectedValue(httpError(403))
    const { store, service } = await loaded()
    await act(store, { action: 'restart', service: service('pf') })
    expect(store.act.error).toEqual(
      rendersAs(
        'Could not synchronize and restart Packet Filter on the backup firewall. The API key lacks the privilege for this action.'
      )
    )
  })

  it('does not read an answer in another shape as success', async () => {
    vi.mocked(postJson).mockResolvedValue({})
    const { store } = await loaded()
    await act(store, { action: 'restart_all' })
    expect(store.act.error).toEqual(
      rendersAs(
        'Could not synchronize and restart the services on the backup firewall. The firewall sent an unexpected answer.'
      )
    )
  })
})
