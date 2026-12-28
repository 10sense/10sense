import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { rendersAs } from '@/tests/messages'
import settingsFixture from '@/tests/fixtures/settings/syslog-settings-get.json'
import emptySearch from '@/tests/fixtures/settings/syslog-settings-search_destinations.json'
import searchFixture from '@/tests/fixtures/settings/syslog-settings-search_destinations.handmade.json'
import destinationFixture from '@/tests/fixtures/settings/syslog-settings-get_destination.handmade.json'
import { SyslogSettingsSchema } from '@shared/zod/settings/logging/settings.dto'
import {
  DestinationItemSchema,
  DestinationSearchSchema,
} from '@shared/zod/settings/logging/destinations.dto'
import { useSyslogDestinationsStore } from '../destinations'
import { useSyslogServiceStore } from '../service'
import { useSyslogSettingsStore } from '../settings'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))

const id = searchFixture.rows[0]!.uuid
const toast = vi.spyOn(bus, 'emit')

/** What the firewall answers to a POST, by path; a function may throw. */
let answers: Record<string, unknown>
/** The paths posted to. */
const posts = () => vi.mocked(postJson).mock.calls.map(([path]) => path)
const bodyOf = (path: string) => vi.mocked(postJson).mock.calls.find(([p]) => p === path)?.[1]

const forbidden = () =>
  new AxiosError('', '', undefined, undefined, {
    status: 403,
    data: {},
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

/** The fields of a destination in a release of OPNsense without "suppress", such as 26.7.7. */
function withoutSuppress(fields: object) {
  const rest = { ...fields }
  Reflect.deleteProperty(rest, 'suppress')
  return rest
}

/** Lets everything run that waits for no held answer. */
const flush = () => new Promise((resolve) => setTimeout(resolve))

let pinia: Pinia
beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
  toast.mockClear()
  answers = {
    '/syslog/settings/set': { result: 'saved' },
    '/syslog/settings/add_destination': { result: 'saved', uuid: id },
    '/syslog/settings/set_destination/{uuid}': { result: 'saved' },
    '/syslog/settings/del_destination/{uuid}': { result: 'deleted' },
    '/syslog/service/reconfigure': { status: 'ok' },
    '/syslog/service/reset': { status: 'ok' },
  }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      structuredClone(path === '/syslog/settings/get' ? settingsFixture : destinationFixture)
    )
  vi.mocked(postSearch)
    .mockReset()
    .mockImplementation(async () => structuredClone(searchFixture))
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => {
      const answer = answers[path]
      return typeof answer === 'function' ? (answer as () => unknown)() : answer
    })
})
afterEach(() => disposePinia(pinia))

const fail = (error: unknown) => () => {
  throw error
}

describe('schemas', () => {
  it('parse the answers of the firewall', () => {
    expect(SyslogSettingsSchema.safeParse(settingsFixture).success).toBe(true)
    expect(DestinationSearchSchema.safeParse(emptySearch).success).toBe(true)
    expect(DestinationSearchSchema.safeParse(searchFixture).success).toBe(true)
    expect(DestinationItemSchema.safeParse(destinationFixture).success).toBe(true)
  })
})

describe('syslog settings', () => {
  async function loaded() {
    const { settings } = useSyslogSettingsStore()
    await settings.load()
    return settings
  }

  it('loads the fields of the card', async () => {
    const settings = await loaded()
    expect(settings.form).toEqual({ loglocal: true, maxpreserve: '31', maxfilesize: '' })
  })

  it('saves exactly the fields of the card, then applies them', async () => {
    const settings = await loaded()
    Object.assign(settings.form!, { loglocal: false, maxfilesize: '10' })
    expect(await settings.save()).toBe(true)
    expect(bodyOf('/syslog/settings/set')).toEqual({
      syslog: { general: { loglocal: '0', maxpreserve: '31', maxfilesize: '10' } },
    })
    expect(posts()).toEqual(['/syslog/settings/set', '/syslog/service/reconfigure'])
    expect(settings.pending).toBe(false)
    expect(toast.mock.calls).toEqual([
      ['system:changed'],
      [
        'notify',
        expect.objectContaining({
          severity: 'success',
          message: rendersAs('Logging settings saved and applied.'),
        }),
      ],
    ])
  })

  it('puts a rejection on its field and applies nothing', async () => {
    answers['/syslog/settings/set'] = {
      result: 'failed',
      validations: { 'syslog.general.maxpreserve': 'Invalid integer value.' },
    }
    const settings = await loaded()
    expect(await settings.save()).toBe(false)
    expect(settings.validations).toEqual({ maxpreserve: 'Invalid integer value.' })
    expect(settings.saveError).toBeNull()
    expect(posts()).toEqual(['/syslog/settings/set'])
  })

  it('reports a rejection without a field', async () => {
    answers['/syslog/settings/set'] = { result: 'failed' }
    const settings = await loaded()
    await settings.save()
    expect(settings.saveError).toEqual(rendersAs('The firewall did not save the logging settings.'))
  })

  it('reports a failed load and a failed save', async () => {
    vi.mocked(getJson).mockRejectedValueOnce(forbidden())
    const settings = await loaded()
    expect(settings.loading).toBe(false)
    expect(settings.loadError).toEqual(
      rendersAs(
        'Could not load the logging settings. The API key lacks the privilege for this action.'
      )
    )
    await settings.load()
    answers['/syslog/settings/set'] = fail(new Error('network'))
    await settings.save()
    expect(settings.saving).toBe(false)
    expect(settings.saveError).toEqual(
      rendersAs('Could not save the logging settings. The firewall sent an unexpected answer.')
    )
  })

  it('says when the settings are saved but not active, and applies them again', async () => {
    answers['/syslog/service/reconfigure'] = { status: 'failed' }
    const settings = await loaded()
    expect(await settings.save()).toBe(true)
    expect(settings.pending).toBe(true)

    answers['/syslog/service/reconfigure'] = { status: 'ok' }
    vi.mocked(postJson).mockClear()
    await settings.apply()
    expect(posts()).toEqual(['/syslog/service/reconfigure'])
    expect(settings.pending).toBe(false)
  })
})

describe('syslog service', () => {
  it('settles what both tabs have pending when Remote applies', async () => {
    const service = useSyslogServiceStore()
    const { settings } = useSyslogSettingsStore()
    await settings.load()
    answers['/syslog/service/reconfigure'] = { status: 'failed' }
    await settings.save()
    service.apply.mark()

    answers['/syslog/service/reconfigure'] = { status: 'ok' }
    await service.apply.apply()
    await nextTick()
    expect(service.apply.pending).toBe(false)
    expect(settings.pending).toBe(false)
  })

  it('settles what both tabs have pending when Local saves', async () => {
    const service = useSyslogServiceStore()
    const { settings } = useSyslogSettingsStore()
    await settings.load()
    service.apply.mark()
    answers['/syslog/service/reconfigure'] = { status: 'failed' }
    await service.apply.apply()
    expect(service.apply.error).not.toBeNull()

    answers['/syslog/service/reconfigure'] = { status: 'ok' }
    await settings.save()
    expect(service.apply.pending).toBe(false)
    expect(service.apply.error).toBeNull()
  })

  it.each(['failed', 'unknown'])(
    'settles nothing when the firewall answers "%s"',
    async (status) => {
      answers['/syslog/service/reconfigure'] = { status }
      const service = useSyslogServiceStore()
      const { settings } = useSyslogSettingsStore()
      await settings.load()
      service.apply.mark()
      await settings.save()
      await nextTick()
      expect(service.apply.pending).toBe(true)
      expect(settings.pending).toBe(true)
    }
  )

  it('keeps the state of one tab from the other', async () => {
    const service = useSyslogServiceStore()
    const { settings } = useSyslogSettingsStore()
    service.apply.mark()
    await nextTick()
    expect(settings.pending).toBe(false)
  })

  it('remembers both after a reload of the page', async () => {
    answers['/syslog/service/reconfigure'] = { status: 'failed' }
    const { settings } = useSyslogSettingsStore()
    await settings.load()
    await settings.save()
    useSyslogServiceStore().apply.mark()
    await nextTick()

    disposePinia(pinia)
    pinia = createPinia()
    setActivePinia(pinia)
    // Applied on Remote, before Local is opened.
    const service = useSyslogServiceStore()
    expect(service.apply.pending).toBe(true)
    answers['/syslog/service/reconfigure'] = { status: 'ok' }
    await service.apply.apply()
    expect(useSyslogSettingsStore().settings.pending).toBe(false)
  })

  describe('while a reconfigure runs', () => {
    /** Holds the next reconfigure; those after it answer `status`, in a later task as a server would. */
    function hold(status = 'ok') {
      const held = deferred<unknown>()
      answers['/syslog/service/reconfigure'] = () => {
        answers['/syslog/service/reconfigure'] = () => flush().then(() => ({ status }))
        return held.promise
      }
      return held
    }
    const reconfigures = () => posts().filter((path) => path === '/syslog/service/reconfigure')

    async function stores() {
      const service = useSyslogServiceStore()
      const destinations = useSyslogDestinationsStore()
      const { settings } = useSyslogSettingsStore()
      await settings.load()
      await destinations.editor.open(id)
      return { service, destinations, settings }
    }

    it("keeps pending a destination saved during Local's", async () => {
      const { service, destinations, settings } = await stores()
      service.apply.mark()
      const held = hold()
      const save = settings.save()
      await flush()
      expect(reconfigures()).toHaveLength(1)
      await destinations.editor.save(destinations.editor.detail!.form)
      held.resolve({ status: 'ok' })
      await save
      expect(service.apply.pending).toBe(true)
    })

    it("keeps pending a destination removed during Remote's", async () => {
      const { service, destinations } = await stores()
      service.apply.mark()
      const held = hold()
      const apply = service.apply.apply()
      await flush()
      await destinations.removal.run(id, 'Central syslog')
      held.resolve({ status: 'ok' })
      await apply
      expect(service.apply.pending).toBe(true)
      await service.apply.apply()
      expect(service.apply.pending).toBe(false)
    })

    it("keeps Local's failure pending, and waits with its request", async () => {
      const { service, settings } = await stores()
      service.apply.mark()
      const held = hold('failed')
      const apply = service.apply.apply()
      const save = settings.save()
      await flush()
      expect(reconfigures()).toHaveLength(1)
      held.resolve({ status: 'ok' })
      await Promise.all([apply, save])
      expect(reconfigures()).toHaveLength(2)
      expect(settings.pending).toBe(true)
      expect(service.apply.pending).toBe(false)
    })

    it("settles what was saved while Local's waited", async () => {
      const { service, settings } = await stores()
      service.apply.mark()
      const held = hold()
      const apply = service.apply.apply()
      const save = settings.save()
      await flush()
      service.apply.mark()
      held.resolve({ status: 'failed' })
      await Promise.all([apply, save])
      await nextTick()
      expect(reconfigures()).toHaveLength(2)
      expect(service.apply.pending).toBe(false)
      expect(settings.pending).toBe(false)
    })

    it("keeps pending what was saved while Remote's waited, as it applies what was there when asked", async () => {
      const { service, settings } = await stores()
      const held = hold()
      const save = settings.save()
      await flush()
      service.apply.mark()
      const apply = service.apply.apply()
      service.apply.mark()
      held.resolve({ status: 'failed' })
      await Promise.all([save, apply])
      await nextTick()
      expect(reconfigures()).toHaveLength(2)
      expect(service.apply.pending).toBe(true)
      expect(settings.pending).toBe(false)
    })

    it('posts the next one after one that fails', async () => {
      const { service, settings } = await stores()
      answers['/syslog/service/reconfigure'] = fail(new Error('network'))
      service.apply.mark()
      await service.apply.apply()
      answers['/syslog/service/reconfigure'] = { status: 'ok' }
      await settings.save()
      expect(reconfigures()).toHaveLength(2)
      expect(service.apply.pending).toBe(false)
    })
  })

  it('resets the log files', async () => {
    const { reset } = useSyslogServiceStore()
    expect(await reset.run()).toBe(true)
    expect(posts()).toEqual(['/syslog/service/reset'])
    expect(toast).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('The log files were reset.'),
    })
  })

  it.each([
    ['refuses', { status: 'failed' }, 'Could not reset the log files.'],
    [
      'lacks the privilege',
      fail(forbidden()),
      'Could not reset the log files. The API key lacks the privilege for this action.',
    ],
  ])('says so when the firewall %s to reset them', async (_, answer, message) => {
    answers['/syslog/service/reset'] = answer
    const { reset } = useSyslogServiceStore()
    expect(await reset.run()).toBe(false)
    expect(reset.busy).toBe(false)
    expect(reset.error).toEqual(rendersAs(message))
  })
})

describe('syslog destinations', () => {
  it('lists the destinations', async () => {
    const { list } = useSyslogDestinationsStore()
    await list.load()
    expect(list.rows).toEqual([
      {
        id,
        description: 'Central syslog',
        transport: 'UDP(4)',
        hostname: '192.0.2.20',
        port: '514',
      },
    ])
  })

  it('shows a transport without a display text as it is', async () => {
    const row = { ...searchFixture.rows[0], transport: 'udp', '%transport': undefined }
    vi.mocked(postSearch).mockResolvedValue({ rows: [row] })
    const { list } = useSyslogDestinationsStore()
    await list.load()
    expect(list.rows[0]?.transport).toBe('udp')
  })

  it('reports a failed load', async () => {
    vi.mocked(postSearch).mockRejectedValue(forbidden())
    const { list } = useSyslogDestinationsStore()
    await list.load()
    expect(list.loading).toBe(false)
    expect(list.error).toEqual(
      rendersAs('Could not load the destinations. The API key lacks the privilege for this action.')
    )
  })

  it('ignores a slow load that a newer one has overtaken', async () => {
    const slow = deferred<unknown>()
    vi.mocked(postSearch).mockReturnValueOnce(slow.promise)
    const { list } = useSyslogDestinationsStore()
    const first = list.load()
    await list.load()
    slow.resolve(emptySearch)
    await first
    expect(list.rows).toHaveLength(1)
  })

  const form = {
    enabled: true,
    transport: 'udp4',
    hostname: '192.0.2.20',
    port: '514',
    certificate: '',
    rfc5424: false,
    suppress: true,
    description: 'Central syslog',
    program: ['audit', 'unbound'],
    level: ['err', 'crit'],
    facility: [],
  }

  it('opens a destination with its choices', async () => {
    const { editor } = useSyslogDestinationsStore()
    await editor.open(id)
    expect(getJson).toHaveBeenCalledExactlyOnceWith('/syslog/settings/get_destination/{uuid}', {
      uuid: id,
    })
    expect(editor.detail?.id).toBe(id)
    expect(editor.detail?.form).toEqual(form)
    const options = editor.detail!.options
    expect(options.transport!.map((o) => o.label)).toEqual([
      'UDP(4)',
      'TCP(4)',
      'UDP(6)',
      'TCP(6)',
      'TLS(4)',
      'TLS(6)',
    ])
    expect(options.certificate![0]).toEqual({ value: '', label: 'None' })
    expect(options.program).toContainEqual({ value: 'unbound', label: 'resolver (unbound)' })
    expect(options.level).toHaveLength(8)
    expect(options.facility).toHaveLength(23)
  })

  it('offers no applications when the firewall lists none', async () => {
    const { destination } = structuredClone(destinationFixture)
    vi.mocked(getJson).mockResolvedValue({ destination: { ...destination, program: [] } })
    const { editor } = useSyslogDestinationsStore()
    await editor.open(id)
    expect(editor.detail?.options.program).toEqual([])
    expect(editor.detail?.form.program).toEqual([])
  })

  it('leaves the applications alone when the firewall could not list them', async () => {
    const { destination } = structuredClone(destinationFixture)
    vi.mocked(getJson).mockResolvedValue({ destination: { ...destination, program: [] } })
    const { editor } = useSyslogDestinationsStore()
    await editor.open(id)
    await editor.save({ ...editor.detail!.form, description: 'Renamed' })
    const body = bodyOf('/syslog/settings/set_destination/{uuid}')
    expect(body).toMatchObject({ destination: { description: 'Renamed', level: 'err,crit' } })
    expect(body).not.toHaveProperty('destination.program')
  })

  it('saves that no application is chosen', async () => {
    const { editor } = useSyslogDestinationsStore()
    await editor.open(id)
    await editor.save({ ...editor.detail!.form, program: [] })
    expect(bodyOf('/syslog/settings/set_destination/{uuid}')).toMatchObject({
      destination: { program: '' },
    })
  })

  // The model's default transport, "udp", is not one of its options.
  const withoutTransport = () => {
    const answer = structuredClone(destinationFixture)
    answer.destination.transport.udp4.selected = 0
    return answer
  }

  it('starts a new destination with the first transport', async () => {
    vi.mocked(getJson).mockResolvedValue(withoutTransport())
    const { editor } = useSyslogDestinationsStore()
    await editor.open()
    expect(getJson).toHaveBeenCalledExactlyOnceWith('/syslog/settings/get_destination')
    expect(editor.detail?.id).toBeNull()
    expect(editor.detail?.form.transport).toBe('udp4')
  })

  it('does not choose a transport for an existing destination', async () => {
    vi.mocked(getJson).mockResolvedValue(withoutTransport())
    const { editor } = useSyslogDestinationsStore()
    await editor.open(id)
    expect(editor.detail?.form.transport).toBe('')
  })

  const wire = {
    destination: {
      enabled: '1',
      transport: 'udp4',
      hostname: '192.0.2.20',
      port: '514',
      certificate: '',
      rfc5424: '0',
      suppress: '1',
      description: 'Central syslog',
      program: 'audit,unbound',
      level: 'err,crit',
      facility: '',
    },
  }

  describe('when the firewall cannot suppress duplicate messages', () => {
    beforeEach(() => {
      const destination = withoutSuppress(destinationFixture.destination)
      vi.mocked(getJson).mockResolvedValue({ destination })
    })

    it('opens a destination without that field', async () => {
      const { editor } = useSyslogDestinationsStore()
      await editor.open(id)
      expect(editor.loadError).toBeNull()
      expect(editor.detail!.form).toStrictEqual(withoutSuppress(form))
    })

    it.each([
      ['saves', id, '/syslog/settings/set_destination/{uuid}'],
      ['adds', undefined, '/syslog/settings/add_destination'],
    ])('%s a destination without it', async (_, record, path) => {
      const { editor } = useSyslogDestinationsStore()
      await editor.open(record)
      expect(await editor.save(editor.detail!.form)).toBe(true)
      expect(bodyOf(path)).toStrictEqual({ destination: withoutSuppress(wire.destination) })
    })
  })

  it('saves a destination, reloads the list and waits for Apply changes', async () => {
    const { editor, list } = useSyslogDestinationsStore()
    const service = useSyslogServiceStore()
    await editor.open(id)
    expect(service.apply.pending).toBe(false)
    expect(await editor.save(editor.detail!.form)).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/syslog/settings/set_destination/{uuid}',
      wire,
      { uuid: id }
    )
    expect(list.rows).toHaveLength(1)
    expect(service.apply.pending).toBe(true)

    answers['/syslog/service/reconfigure'] = { status: 'failed' }
    await service.apply.apply()
    expect(service.apply.pending).toBe(true)
    answers['/syslog/service/reconfigure'] = { status: 'ok' }
    await service.apply.apply()
    expect(service.apply.pending).toBe(false)
  })

  it('adds a destination, named by its host when it has no description', async () => {
    const { editor } = useSyslogDestinationsStore()
    await editor.open()
    await editor.save({ ...form, description: '' })
    expect(postJson).toHaveBeenCalledExactlyOnceWith('/syslog/settings/add_destination', {
      destination: { ...wire.destination, description: '' },
    })
    expect(useSyslogServiceStore().apply.changes).toContainEqual({
      severity: 'success',
      message: rendersAs('Destination "192.0.2.20" added. Apply changes to activate.'),
    })
  })

  it('has the firewall check a destination without saving it', async () => {
    const { editor } = useSyslogDestinationsStore()
    await editor.open(id)
    const path = '/tensense/model/validate/{module}/{controller}/{path}/{uuid}'
    answers[path] = {
      result: 'failed',
      validations: {
        'destination.hostname': 'Transport protocol does not match address in hostname',
      },
    }
    expect(await editor.verify!({ ...editor.detail!.form, hostname: '::1' })).toEqual({
      hostname: 'Transport protocol does not match address in hostname',
    })
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      path,
      { destination: { ...wire.destination, hostname: '::1' } },
      { module: 'syslog', controller: 'settings', path: 'destinations.destination', uuid: id }
    )
  })

  it('puts rejections on their fields and leaves nothing pending', async () => {
    answers['/syslog/settings/set_destination/{uuid}'] = {
      result: 'failed',
      validations: {
        'destination.hostname': 'A value is required.',
        'destination.certificate': 'A certificate is required for tls types',
      },
    }
    const { editor } = useSyslogDestinationsStore()
    await editor.open(id)
    expect(await editor.save(editor.detail!.form)).toBe(false)
    expect(editor.validations).toEqual({
      hostname: 'A value is required.',
      certificate: 'A certificate is required for tls types',
    })
    expect(useSyslogServiceStore().apply.pending).toBe(false)
  })

  it('reports a save without a reason, and one that fails', async () => {
    const { editor } = useSyslogDestinationsStore()
    await editor.open(id)
    answers['/syslog/settings/set_destination/{uuid}'] = { result: 'failed' }
    await editor.save(editor.detail!.form)
    expect(editor.saveError).toEqual(rendersAs('The firewall did not save the destination.'))
    answers['/syslog/settings/set_destination/{uuid}'] = fail(new Error('network'))
    await editor.save(editor.detail!.form)
    expect(editor.saveError).toEqual(
      rendersAs('Could not save the destination. The firewall sent an unexpected answer.')
    )
    expect(editor.saving).toBe(false)
  })

  it('removes a destination, reloads the list and waits for Apply changes', async () => {
    const { removal } = useSyslogDestinationsStore()
    expect(await removal.run(id, 'Central syslog')).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/syslog/settings/del_destination/{uuid}',
      {},
      { uuid: id }
    )
    expect(postSearch).toHaveBeenCalledOnce()
    expect(useSyslogServiceStore().apply.pending).toBe(true)
  })

  it('says when a destination was not removed', async () => {
    answers['/syslog/settings/del_destination/{uuid}'] = { result: 'not found' }
    const { removal } = useSyslogDestinationsStore()
    expect(await removal.run(id, 'Central syslog')).toBe(false)
    expect(removal.error).toEqual(rendersAs('Could not remove "Central syslog".'))
    expect(useSyslogServiceStore().apply.pending).toBe(false)
  })
})
