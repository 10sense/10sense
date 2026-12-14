import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { rendered, rendersAs } from '@/tests/messages'
import values from '@/tests/fixtures/settings/core-firmware-get.json'
import choices from '@/tests/fixtures/settings/core-firmware-get_options.json'
import rejected from '@/tests/fixtures/settings/core-firmware-set.handmade.json'
import info from '@/tests/fixtures/settings/core-firmware-info.handmade.json'
import {
  FirmwareOptionsSchema,
  FirmwareSettingsSchema,
  FirmwareSetSchema,
} from '@shared/zod/settings/updates/firmwareSettings.dto'
import { useFirmwareInfoStore } from '../updates/firmwareInfo'
import { useFirmwareSettingsStore } from '../updates/firmwareSettings'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
const emit = vi.spyOn(bus, 'emit')

/** What the firewall holds, with a subscription key. */
const SECRET = 'a1b2c3d4-0000-1111-2222-333344445555'
const held = (firmware: Partial<typeof values.firmware> = {}) => ({
  firmware: { ...values.firmware, subscription: SECRET, reboot: '1', aux: '1', ...firmware },
})

function forbidden() {
  const config = { headers: new AxiosHeaders() }
  const response = { status: 403, statusText: 'Forbidden', headers: {}, config, data: {} }
  return new AxiosError('Forbidden', undefined, config, null, response)
}

function answerReads(firmware = held()) {
  vi.mocked(getJson).mockImplementation(async (path) =>
    path === '/core/firmware/get_options'
      ? choices
      : path === '/core/firmware/get'
        ? firmware
        : info
  )
}

async function loaded() {
  const { settings } = useFirmwareSettingsStore()
  await settings.load()
  if (!settings.form || !settings.options) throw new Error('not loaded')
  return { settings, form: settings.form, options: settings.options }
}

beforeEach(() => {
  setActivePinia(createPinia())
  emit.mockClear()
  answerReads()
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
})

describe('firmware settings schemas', () => {
  it('keep the fields of the card from the captured answer, not the plugins', () => {
    expect(FirmwareSettingsSchema.parse(held())).toEqual({
      firmware: { mirror: '', flavour: '', type: '', subscription: SECRET, reboot: '1', aux: '1' },
    })
  })

  it('parse the captured options, in the order of the firewall', () => {
    const parsed = FirmwareOptionsSchema.parse(choices)
    expect(Object.entries(parsed.families)).toEqual([
      ['business', 'Business'],
      ['', 'Community'],
      ['devel', 'Development'],
    ])
    expect(parsed.flavours).toEqual({ '': '(default)' })
    expect(Object.keys(parsed.mirrors)).toHaveLength(20)
  })

  it('read an empty map, which PHP encodes as a list, as no options', () => {
    expect(FirmwareOptionsSchema.parse({ ...choices, flavours: [] }).flavours).toEqual({})
  })

  it('parse the answers of a save', () => {
    expect(FirmwareSetSchema.parse({ status: 'ok' })).toEqual({ status: 'ok' })
    expect(FirmwareSetSchema.parse(rejected).status_msg).toHaveLength(2)
  })
})

describe('firmware settings store: load', () => {
  it('reads both endpoints and holds the shown fields only', async () => {
    const { form, options } = await loaded()
    expect(getJson).toHaveBeenCalledWith('/core/firmware/get_options')
    expect(getJson).toHaveBeenCalledWith('/core/firmware/get')
    expect(form).toEqual({
      mirror: '',
      flavour: '',
      type: '',
      subscription: SECRET,
      reboot: true,
      aux: true,
    })
    expect(options.types.map(({ label }) => label)).toEqual([
      'Business',
      'Community',
      'Development',
    ])
    expect(options.flavours).toEqual([{ value: '', label: '(default)' }])
    expect(options.mirrors[0]).toEqual({ value: '', label: '(default)' })
  })

  it('keeps a value that the firewall holds and does not offer selectable', async () => {
    answerReads(held({ mirror: 'https://pkg.example.test/opnsense', flavour: 'custom/flavour' }))
    const { form, options } = await loaded()
    expect(form.mirror).toBe('https://pkg.example.test/opnsense')
    expect(options.mirrors[options.mirrors.length - 1]).toEqual({
      value: 'https://pkg.example.test/opnsense',
      label: 'https://pkg.example.test/opnsense',
    })
    expect(options.flavours[options.flavours.length - 1]).toEqual({
      value: 'custom/flavour',
      label: 'custom/flavour',
    })
    // Offered ones are not doubled.
    expect(options.types).toHaveLength(3)
  })

  it('says that a privilege is missing', async () => {
    vi.mocked(getJson).mockRejectedValue(forbidden())
    const { settings } = useFirmwareSettingsStore()
    await settings.load()
    expect(settings.loadError).toEqual(
      rendersAs(
        'Could not load the firmware settings. The API key lacks the privilege for this action.'
      )
    )
    expect(settings.loading).toBe(false)
  })
})

describe('firmware settings store: save', () => {
  it('sends the loaded fields, with the flags as "0" or "1", and not the plugins', async () => {
    const { settings, form } = await loaded()
    form.mirror = 'https://pkg.opnsense.org'
    form.type = 'devel'
    form.aux = false
    expect(await settings.save()).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith('/core/firmware/set', {
      firmware: {
        mirror: 'https://pkg.opnsense.org',
        flavour: '',
        type: 'devel',
        subscription: SECRET,
        reboot: '1',
        aux: '0',
      },
    })
    expect(emit).toHaveBeenCalledWith(
      'notify',
      expect.objectContaining({ severity: 'success', id: 'settings:firmware' })
    )
  })

  it('sends a value it kept but does not offer, as it was', async () => {
    answerReads(held({ mirror: 'https://pkg.example.test/opnsense' }))
    const { settings } = await loaded()
    await settings.save()
    expect(vi.mocked(postJson).mock.calls[0]?.[1]).toEqual({
      firmware: {
        mirror: 'https://pkg.example.test/opnsense',
        flavour: '',
        type: '',
        subscription: SECRET,
        reboot: '1',
        aux: '1',
      },
    })
  })

  it('sends a new key without the blanks around it, and an empty one to remove it', async () => {
    const { settings, form } = await loaded()
    form.subscription = ' b1b2c3d4-0000-1111-2222-333344445555 '
    await settings.save()
    form.subscription = ''
    await settings.save()
    expect(
      vi
        .mocked(postJson)
        .mock.calls.map(([, body]) => (body as { firmware: { subscription: string } }).firmware)
        .map(({ subscription }) => subscription)
    ).toEqual(['b1b2c3d4-0000-1111-2222-333344445555', ''])
  })

  it('keeps the key out of every message', async () => {
    const { settings } = await loaded()
    await settings.save()
    vi.mocked(postJson).mockResolvedValue(rejected)
    await settings.save()
    vi.mocked(postJson).mockRejectedValue(forbidden())
    await settings.save()
    expect(JSON.stringify([emit.mock.calls, settings.saveError])).not.toContain(SECRET)
  })

  it('applies at once: nothing is posted but the set', async () => {
    const { settings } = await loaded()
    await settings.save()
    expect(vi.mocked(postJson).mock.calls.map(([path]) => path)).toEqual(['/core/firmware/set'])
    expect(settings.pending).toBe(false)
  })

  it('shows the sentences of a refusal as the general error, on no field', async () => {
    vi.mocked(postJson).mockResolvedValue(rejected)
    const { settings } = await loaded()
    expect(await settings.save()).toBe(false)
    expect(settings.validations).toEqual({})
    expect(rendered(settings.saveError)).toBe(
      'The firewall did not save the firmware settings. A valid subscription is required for this firmware mirror Unable to set invalid firmware release type'
    )
    expect(emit).not.toHaveBeenCalled()
  })

  it('flattens a field that failed several rules', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'failure', status_msg: [['One.', 'Two.']] })
    const { settings } = await loaded()
    await settings.save()
    expect(rendered(settings.saveError)).toContain('One. Two.')
  })

  it('says that nothing was saved when the firewall refuses without a reason', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'failure' })
    const { settings } = await loaded()
    await settings.save()
    expect(rendered(settings.saveError)).toBe('The firewall did not save the firmware settings.')
  })

  it('says that a privilege is missing', async () => {
    vi.mocked(postJson).mockRejectedValue(forbidden())
    const { settings } = await loaded()
    expect(await settings.save()).toBe(false)
    expect(rendered(settings.saveError)).toBe(
      'Could not save the firmware settings. The API key lacks the privilege for this action.'
    )
    expect(settings.saving).toBe(false)
  })

  it('reloads the package lists after a save, if they were loaded', async () => {
    const list = useFirmwareInfoStore()
    await list.load()
    const { settings } = await loaded()
    vi.mocked(getJson).mockClear()
    await settings.save()
    await vi.waitFor(() =>
      expect(vi.mocked(getJson).mock.calls.map(([path]) => path)).toEqual(['/core/firmware/info'])
    )
  })

  it('reloads the package lists after a save while they are still loading the first time', async () => {
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    let infoCalls = 0
    vi.mocked(getJson).mockImplementation(async (path) => {
      if (path === '/core/firmware/info') {
        // Only the first request waits: it began before the save.
        if (++infoCalls === 1) await gate
        return info
      }
      return path === '/core/firmware/get_options' ? choices : held()
    })
    const loading = useFirmwareInfoStore().load()
    const { settings } = await loaded()
    await settings.save()
    release()
    await loading
    expect(infoCalls).toBe(2)
  })

  it('leaves the package lists alone if nobody loaded them', async () => {
    const { settings } = await loaded()
    vi.mocked(getJson).mockClear()
    await settings.save()
    expect(getJson).not.toHaveBeenCalled()
  })

  it('leaves the package lists alone if the save failed', async () => {
    await useFirmwareInfoStore().load()
    const { settings } = await loaded()
    vi.mocked(postJson).mockResolvedValue(rejected)
    vi.mocked(getJson).mockClear()
    await settings.save()
    expect(getJson).not.toHaveBeenCalled()
  })
})
