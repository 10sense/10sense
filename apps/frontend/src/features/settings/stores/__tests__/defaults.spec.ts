import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { bus } from '@/lib/bus'
import { rendered } from '@/tests/messages'
import { getJson, postJson } from '@/lib/api'
import {
  DefaultsSchema,
  FactoryDefaultsResultSchema,
} from '@shared/zod/settings/backup/defaults.dto'
import { useFactoryDefaultsStore } from '../backup/defaults'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

// Made by hand from DefaultsController.php: there is no capture of either answer.
const getAnswer = { default_ip: '192.168.1.1' }

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(getAnswer)
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
})

describe('factory defaults schemas', () => {
  it('parse the answers written down from upstream, and tolerate more', () => {
    expect(DefaultsSchema.parse(getAnswer).default_ip).toBe('192.168.1.1')
    expect(DefaultsSchema.parse({ default_ip: '10.0.0.1', other: 1 }).default_ip).toBe('10.0.0.1')
    expect(DefaultsSchema.parse({}).default_ip).toBeUndefined()
    expect(FactoryDefaultsResultSchema.parse({ status: 'ok', more: 1 }).status).toBe('ok')
  })
})

describe('factory defaults: the default address', () => {
  it('reads it', async () => {
    const store = useFactoryDefaultsStore()
    await store.load()
    expect(getJson).toHaveBeenCalledWith('/core/defaults/get')
    expect(store.defaultIp).toBe('192.168.1.1')
  })

  it.each([
    ['fails', () => vi.mocked(getJson).mockRejectedValue(new Error('down'))],
    ['has the wrong shape', () => vi.mocked(getJson).mockResolvedValue({ default_ip: 5 })],
    ['has no address', () => vi.mocked(getJson).mockResolvedValue({})],
  ])('is left out when the answer %s, without an error', async (_, arrange) => {
    arrange()
    const store = useFactoryDefaultsStore()
    await expect(store.load()).resolves.toBeUndefined()
    expect(store.defaultIp).toBeUndefined()
  })
})

describe('factory defaults: reset', () => {
  it('sends nothing until it is run, then one POST', async () => {
    const store = useFactoryDefaultsStore()
    await store.load()
    expect(postJson).not.toHaveBeenCalled()
    expect(await store.reset.run()).toBe(true)
    expect(postJson).toHaveBeenCalledTimes(1)
    expect(postJson).toHaveBeenCalledWith('/core/defaults/factory_defaults')
    expect(store.isScheduled).toBe(true)
  })

  it('is not scheduled before the firewall answered', () => {
    expect(useFactoryDefaultsStore().isScheduled).toBe(false)
  })

  it('is a failure when the firewall answers "failed"', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'failed' })
    const store = useFactoryDefaultsStore()
    const detach = store.reset.attach()
    expect(await store.reset.run()).toBe(false)
    expect(rendered(store.reset.error)).toContain('Could not reset the firewall.')
    expect(store.isScheduled).toBe(false)
    detach()
  })

  it.each([{}, { status: '' }, { status: 'busy' }, { errorMessage: '' }, { errorMessage: ' ' }])(
    'says it is not confirmed when the answer %j says neither',
    async (answer) => {
      vi.mocked(postJson).mockResolvedValue(answer)
      const store = useFactoryDefaultsStore()
      const detach = store.reset.attach()
      expect(await store.reset.run()).toBe(false)
      expect(rendered(store.reset.error)).toContain('did not confirm')
      expect(rendered(store.reset.error)).not.toContain('Could not reset')
      expect(store.isScheduled).toBe(false)
      detach()
    }
  )

  it('says it is not confirmed, not that it failed, when no answer came', async () => {
    vi.mocked(postJson).mockRejectedValue(new Error('timeout'))
    const store = useFactoryDefaultsStore()
    const detach = store.reset.attach()
    expect(await store.reset.run()).toBe(false)
    const text = rendered(store.reset.error)
    expect(text).toContain('did not confirm')
    expect(text).toContain('may be resetting and shutting down')
    expect(text).not.toContain('Could not reset')
    expect(store.isScheduled).toBe(false)
    detach()
  })

  it('says it is not confirmed when the answer cannot be read', async () => {
    vi.mocked(postJson).mockResolvedValue('<html>')
    const store = useFactoryDefaultsStore()
    const detach = store.reset.attach()
    expect(await store.reset.run()).toBe(false)
    expect(rendered(store.reset.error)).toContain('did not confirm')
    detach()
  })

  it('says it could not, when the firewall refused with a 403 or an error message', async () => {
    const refused = new AxiosError('x', '403', undefined, undefined, {
      status: 403,
      data: {},
    } as AxiosResponse)
    vi.mocked(postJson).mockRejectedValueOnce(refused)
    const store = useFactoryDefaultsStore()
    const detach = store.reset.attach()
    expect(await store.reset.run()).toBe(false)
    expect(rendered(store.reset.error)).toContain('Could not reset the firewall.')
    vi.mocked(postJson).mockResolvedValueOnce({ errorMessage: 'No.' })
    expect(await store.reset.run()).toBe(false)
    expect(rendered(store.reset.error)).toContain('Could not reset the firewall.')
    expect(rendered(store.reset.error)).toContain('No.')
    detach()
  })

  it('says it is not confirmed for a 5xx, though it comes with a message', async () => {
    vi.mocked(postJson).mockRejectedValue(
      new AxiosError('x', '502', undefined, undefined, {
        status: 502,
        data: { errorMessage: 'Bad gateway' },
      } as AxiosResponse)
    )
    const store = useFactoryDefaultsStore()
    const detach = store.reset.attach()
    expect(await store.reset.run()).toBe(false)
    expect(rendered(store.reset.error)).toContain('did not confirm')
    detach()
  })

  it('refuses a second reset once one is scheduled, and announces the shutdown once', async () => {
    const toasts: { message: unknown }[] = []
    const onNotify = (n: (typeof toasts)[number]) => void toasts.push(n)
    bus.on('notify', onNotify)
    const store = useFactoryDefaultsStore()
    expect(await store.reset.run()).toBe(true)
    expect(await store.reset.run()).toBe(true)
    bus.off('notify', onNotify)
    expect(postJson).toHaveBeenCalledTimes(1)
    expect(toasts).toHaveLength(1)
    expect(rendered(toasts[0]!.message as never)).toContain('shut down')
  })

  it('sends one request when called twice at once', async () => {
    const store = useFactoryDefaultsStore()
    await Promise.all([store.reset.run(), store.reset.run()])
    expect(postJson).toHaveBeenCalledTimes(1)
  })
})
