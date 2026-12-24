import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { rendersAs } from '@/tests/messages'
import fixture from '@/tests/fixtures/settings/trust-settings-get.json'
import { TrustSettingsSchema } from '@shared/zod/settings/certificates/trustSettings.dto'
import { useTrustSettingsStore } from '../trustSettings'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), RECONFIGURE_TIMEOUT: 120_000 }))
const emit = vi.spyOn(bus, 'emit')

/** The firewall's answer with only the intermediate certificates stored. */
const configured = () => ({ trust: { ...fixture.trust, store_intermediate_certs: '1' } })

/** Answers the two POSTs of a save. */
function answer({
  set = { result: 'saved' } as unknown,
  reconfigure = { status: 'ok' } as unknown,
} = {}) {
  vi.mocked(postJson).mockImplementation(async (path) =>
    path === '/trust/settings/set' ? set : reconfigure
  )
}
const posted = () => vi.mocked(postJson).mock.calls.map(([path]) => path)

function forbidden() {
  const config = { headers: new AxiosHeaders() }
  const response = { status: 403, statusText: 'Forbidden', headers: {}, config, data: {} }
  return new AxiosError('Forbidden', undefined, config, null, response)
}

async function loaded() {
  const { settings } = useTrustSettingsStore()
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

describe('trust settings schema', () => {
  it('keeps the fields of the card from the captured answer', () => {
    expect(TrustSettingsSchema.parse(fixture)).toEqual({
      trust: { store_intermediate_certs: '0', fetch_crls: '0' },
    })
  })
})

describe('trust settings store: load', () => {
  it('converts the wire values', async () => {
    const { form } = await loaded()
    expect(getJson).toHaveBeenCalledExactlyOnceWith('/trust/settings/get')
    expect(form).toEqual({ store_intermediate_certs: true, fetch_crls: false })
  })

  it('says that a privilege is missing', async () => {
    vi.mocked(getJson).mockRejectedValue(forbidden())
    const { settings } = useTrustSettingsStore()
    await settings.load()
    expect(settings.loadError).toEqual(
      rendersAs(
        'Could not load the trust settings. The API key lacks the privilege for this action.'
      )
    )
    expect(settings.loading).toBe(false)
  })

  it('keeps the newest of two answers', async () => {
    let answerFirst: (answer: unknown) => void = () => {}
    vi.mocked(getJson).mockReturnValueOnce(new Promise((resolve) => (answerFirst = resolve)))
    const { settings } = useTrustSettingsStore()
    const first = settings.load()
    await settings.load()
    answerFirst(fixture)
    await first
    expect(settings.form).toEqual({ store_intermediate_certs: true, fetch_crls: false })
  })
})

describe('trust settings store: save', () => {
  it('sends only the two fields of the card, so the firewall keeps the rest', async () => {
    const { settings, form } = await loaded()
    form.store_intermediate_certs = false
    form.fetch_crls = true
    expect(await settings.save()).toBe(true)
    expect(postJson).toHaveBeenCalledWith('/trust/settings/set', {
      trust: { store_intermediate_certs: '0', fetch_crls: '1' },
    })
  })

  it('then applies the settings', async () => {
    const { settings } = await loaded()
    await settings.save()
    expect(posted()).toEqual(['/trust/settings/set', '/trust/settings/reconfigure'])
    expect(emit.mock.calls).toEqual([
      ['system:changed'],
      [
        'notify',
        expect.objectContaining({
          severity: 'success',
          message: rendersAs('Trust settings saved and applied.'),
        }),
      ],
    ])
  })

  it('puts the message of a rejected save on its field', async () => {
    answer({ set: { result: 'failed', validations: { 'trust.fetch_crls': 'Not like that.' } } })
    const { settings } = await loaded()
    expect(await settings.save()).toBe(false)
    expect(settings.validations).toEqual({ fetch_crls: 'Not like that.' })
    expect(settings.saveError).toBeNull()
    expect(posted()).toEqual(['/trust/settings/set'])
  })

  // The firewall checks this rule on every save, whatever is sent.
  it('shows a message about a field that the card lacks as a general error', async () => {
    const message = 'Can not enable config constraints without modifying one of them'
    answer({
      set: { result: 'failed', validations: { 'trust.enable_config_constraints': message } },
    })
    const { settings } = await loaded()
    expect(await settings.save()).toBe(false)
    expect(settings.validations).toEqual({})
    expect(settings.saveError).toEqual(
      rendersAs(
        `The firewall did not save the trust settings. enable_config_constraints: ${message}`
      )
    )
  })

  it('says that a save did not reach the firewall', async () => {
    vi.mocked(postJson).mockRejectedValue(new AxiosError('Network Error'))
    const { settings } = await loaded()
    expect(await settings.save()).toBe(false)
    expect(settings.saveError).toEqual(
      rendersAs('Could not save the trust settings. Check the connection to the firewall.')
    )
    expect(settings.saving).toBe(false)
  })

  it('keeps settings that could not be applied pending, and retries the apply only', async () => {
    answer({ reconfigure: { status: 'failed' } })
    const { settings } = await loaded()
    expect(await settings.save()).toBe(true)
    expect(settings.pending).toBe(true)

    answer()
    vi.mocked(postJson).mockClear()
    await settings.apply()
    expect(posted()).toEqual(['/trust/settings/reconfigure'])
    expect(settings.pending).toBe(false)
  })
})

describe('trust settings store: live check', () => {
  it("asks the firewall's check about the two fields, as a save sends them, and saves nothing", async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'trust.fetch_crls': 'Value should be a boolean (0,1).' },
    })
    const { settings, form } = await loaded()
    form.fetch_crls = true
    expect(await settings.verify!(form)).toEqual({ fetch_crls: 'Value should be a boolean (0,1).' })
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { trust: { store_intermediate_certs: '1', fetch_crls: '1' } },
      { module: 'trust', controller: 'settings', path: 'trust' }
    )
  })
})
