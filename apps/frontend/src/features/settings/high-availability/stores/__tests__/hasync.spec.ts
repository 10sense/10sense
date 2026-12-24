import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { rendersAs } from '@/tests/messages'
import fixture from '@/tests/fixtures/settings/core-hasync-get.json'
import { HasyncSchema } from '@shared/zod/settings/high-availability/hasync.dto'
import { useHasyncStore } from '../hasync'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), RECONFIGURE_TIMEOUT: 120_000 }))
const emit = vi.spyOn(bus, 'emit')

/** The firewall's answer with other values than the fixture's. */
const configured = () => ({
  hasync: {
    ...fixture.hasync,
    disablepreempt: '1',
    pfsyncdefer: '1',
    pfsyncinterface: {
      '': { value: 'Disabled', selected: 0 },
      lan: { value: 'LAN', selected: 1 },
      wan: { value: 'WAN', selected: 0 },
    },
    pfsyncpeerip: '10.0.0.2',
    synchronizetoip: 'https://10.0.0.2',
    username: 'root',
    password: 'hunter2',
    syncitems: {
      'syslog-ng': { value: 'System logging', selected: 1 },
      dnsresolver: { value: 'Unbound DNS', selected: 0 },
      virtualip: { value: 'Virtual IPs', selected: 1 },
    },
  },
})

/** What `set` is sent for `configured()`, unedited. */
const wire = {
  pfsyncinterface: 'lan',
  pfsyncpeerip: '10.0.0.2',
  disablepreempt: '1',
  disconnectppps: '0',
  pfsyncdefer: '1',
  synchronizetoip: 'https://10.0.0.2',
  username: 'root',
  verifypeer: '0',
  syncitems: 'syslog-ng,virtualip',
}

/** Answers the two POSTs of a save. */
function answer({
  set = { result: 'saved' } as unknown,
  reconfigure = { status: 'ok' } as unknown,
} = {}) {
  vi.mocked(postJson).mockImplementation(async (path) =>
    path === '/core/hasync/set' ? set : reconfigure
  )
}
const posted = () => vi.mocked(postJson).mock.calls.map(([path]) => path)

function forbidden() {
  const config = { headers: new AxiosHeaders() }
  const response = { status: 403, statusText: 'Forbidden', headers: {}, config, data: {} }
  return new AxiosError('Forbidden', undefined, config, null, response)
}

async function loaded() {
  const { settings } = useHasyncStore()
  await settings.load()
  const form = settings.form
  if (!form) throw new Error('not loaded')
  return { settings, form }
}

beforeEach(() => {
  setActivePinia(createPinia())
  emit.mockClear()
  vi.mocked(getJson).mockReset().mockResolvedValue(configured())
  vi.mocked(postJson).mockReset()
  answer()
})

describe('hasync schema', () => {
  it('parses the captured answer', () => {
    const { hasync } = HasyncSchema.parse(fixture)
    expect(hasync.pfsyncinterface['']).toEqual({ value: 'Disabled', selected: 1 })
    expect(Object.keys(hasync.syncitems)).toHaveLength(33)
  })
})

describe('hasync store: load', () => {
  it('converts the wire values', async () => {
    const { settings, form } = await loaded()
    expect(form).toEqual({
      pfsyncinterface: 'lan',
      pfsyncpeerip: '10.0.0.2',
      disablepreempt: true,
      disconnectppps: false,
      pfsyncdefer: true,
      synchronizetoip: 'https://10.0.0.2',
      username: 'root',
      password: '',
      verifypeer: false,
      syncitems: ['syslog-ng', 'virtualip'],
    })
    expect(settings.options).toEqual({
      interfaces: [
        { value: '', label: 'Disabled' },
        { value: 'lan', label: 'LAN' },
        { value: 'wan', label: 'WAN' },
      ],
      services: [
        { value: 'syslog-ng', label: 'System logging' },
        { value: 'dnsresolver', label: 'Unbound DNS' },
        { value: 'virtualip', label: 'Virtual IPs' },
      ],
    })
  })

  it('shows settings that were never saved as disabled', async () => {
    vi.mocked(getJson).mockResolvedValue({ hasync: { ...fixture.hasync, pfsyncdefer: '' } })
    const { form } = await loaded()
    expect(form).toMatchObject({ pfsyncinterface: '', pfsyncdefer: false, syncitems: [] })
  })

  it('shows an interface that no longer exists as disabled', async () => {
    const answered = configured()
    answered.hasync.pfsyncinterface.lan.selected = 0
    vi.mocked(getJson).mockResolvedValue(answered)
    const { form } = await loaded()
    expect(form.pfsyncinterface).toBe('')
  })

  it('does not keep the stored password, which the firewall sends along', async () => {
    const { settings } = await loaded()
    expect(settings.form?.username).toBe('root')
    expect(JSON.stringify(settings)).not.toContain('hunter2')
  })

  it('fails without a list of services, as saving would then clear the selection', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getJson).mockResolvedValue({ hasync: { ...fixture.hasync, syncitems: [] } })
    const { settings } = useHasyncStore()
    await settings.load()
    expect(settings.form).toBeNull()
    expect(settings.loadError).toEqual(
      rendersAs(
        'Could not load the high availability settings. The firewall sent an unexpected answer.'
      )
    )
    expect(log).toHaveBeenCalledWith(expect.any(String), ['hasync.syncitems'])
    log.mockRestore()
  })

  it('says that a privilege is missing', async () => {
    vi.mocked(getJson).mockRejectedValue(forbidden())
    const { settings } = useHasyncStore()
    await settings.load()
    expect(settings.loadError).toEqual(
      rendersAs(
        'Could not load the high availability settings. The API key lacks the privilege for this action.'
      )
    )
    expect(settings.loading).toBe(false)
  })
})

describe('hasync store: save', () => {
  it('sends only the fields of the page, and no empty password, so the stored one is kept', async () => {
    const { settings } = await loaded()
    expect(await settings.save()).toBe(true)
    expect(postJson).toHaveBeenCalledWith('/core/hasync/set', { hasync: wire })
  })

  it('sends a new password as it was typed', async () => {
    const { settings, form } = await loaded()
    form.password = ' p&ss <word> '
    await settings.save()
    expect(postJson).toHaveBeenCalledWith('/core/hasync/set', {
      hasync: { ...wire, password: ' p&ss <word> ' },
    })
  })

  it('puts a message about the password on its field', async () => {
    answer({ set: { result: 'failed', validations: { 'hasync.password': 'Not like that.' } } })
    const { settings } = await loaded()
    await settings.save()
    expect(settings.validations).toEqual({ password: 'Not like that.' })
  })

  it('then applies the settings', async () => {
    const { settings } = await loaded()
    await settings.save()
    expect(posted()).toEqual(['/core/hasync/set', '/core/hasync/reconfigure'])
    expect(emit.mock.calls).toEqual([
      ['system:changed'],
      [
        'notify',
        expect.objectContaining({
          severity: 'success',
          message: rendersAs('High availability settings saved and applied.'),
        }),
      ],
    ])
  })

  it('converts edited values to wire values', async () => {
    const { settings, form } = await loaded()
    Object.assign(form, {
      pfsyncinterface: '',
      disablepreempt: false,
      verifypeer: true,
      syncitems: [],
    })
    await settings.save()
    expect(postJson).toHaveBeenCalledWith('/core/hasync/set', {
      hasync: {
        ...wire,
        pfsyncinterface: '',
        disablepreempt: '0',
        verifypeer: '1',
        syncitems: '',
      },
    })
  })

  it('puts the messages of a rejected save on their fields', async () => {
    const message = 'Please specify a valid network segment or IP address.'
    answer({ set: { result: 'failed', validations: { 'hasync.pfsyncpeerip': message } } })
    const { settings } = await loaded()
    expect(await settings.save()).toBe(false)
    expect(settings.validations).toEqual({ pfsyncpeerip: message })
    expect(settings.saveError).toBeNull()
    expect(posted()).toEqual(['/core/hasync/set'])
  })

  it('shows a general error when a rejected save names no field of the page', async () => {
    answer({ set: { result: 'failed' } })
    const { settings } = await loaded()
    await settings.save()
    expect(settings.saveError).toEqual(
      rendersAs('The firewall did not save the high availability settings.')
    )
  })

  it('says that a save did not reach the firewall', async () => {
    vi.mocked(postJson).mockRejectedValue(new AxiosError('Network Error'))
    const { settings } = await loaded()
    await settings.save()
    expect(settings.saveError).toEqual(
      rendersAs(
        'Could not save the high availability settings. Check the connection to the firewall.'
      )
    )
    expect(settings.saving).toBe(false)
  })

  it('keeps settings that could not be applied pending, and retries the apply only', async () => {
    answer({ reconfigure: { status: 'error' } })
    const { settings } = await loaded()
    expect(await settings.save()).toBe(true)
    expect(settings.pending).toBe(true)

    answer()
    vi.mocked(postJson).mockClear()
    await settings.apply()
    expect(posted()).toEqual(['/core/hasync/reconfigure'])
    expect(settings.pending).toBe(false)
  })
})

describe('hasync store: live check', () => {
  it("asks the firewall's check about the fields as a save sends them, and saves nothing", async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'hasync.synchronizetoip': 'Not an address.' },
    })
    const { settings, form } = await loaded()
    expect(await settings.verify!(form)).toEqual({ synchronizetoip: 'Not an address.' })
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { hasync: wire },
      { module: 'core', controller: 'hasync', path: 'hasync' }
    )
  })

  it('never sends a password to it', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'ok' })
    const { settings, form } = await loaded()
    form.password = 'p&ss'
    await settings.verify!(form)
    expect(JSON.stringify(vi.mocked(postJson).mock.calls)).not.toContain('p&ss')
  })
})
