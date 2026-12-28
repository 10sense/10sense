import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { planSettings, useServiceProvidersStore } from '../serviceProviders'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))

const telekom = {
  name: 'Internet',
  apn: 'internet.telekom',
  username: 'telekom',
  password: 'tm',
  cdma: false,
}
const sprint = { name: 'Sprint', apn: '', username: 'user', password: 'pass', cdma: true }
/** What the plugin answers: the plans it read from core's file. */
const answer = {
  countries: [
    {
      code: 'DE',
      providers: [
        { name: 'Telekom', plans: [telekom, { ...telekom, name: 'Web', apn: 'web.telekom' }] },
        {
          name: 'Aldi',
          plans: [{ ...telekom, name: 'internet.eplus.de', apn: 'internet.eplus.de' }],
        },
      ],
    },
    { code: 'US', providers: [{ name: 'Sprint', plans: [sprint] }] },
  ],
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(answer)
})

describe('planSettings', () => {
  it('dials *99# with the access point on GSM, #777 without one on CDMA', () => {
    expect(planSettings(telekom)).toEqual({
      phone: '*99#',
      apn: 'internet.telekom',
      username: 'telekom',
      password: 'tm',
    })
    expect(planSettings(sprint)).toMatchObject({ phone: '#777', apn: '' })
  })
})

describe('service providers store', () => {
  it('reads the plans once, from the plugin', async () => {
    const store = useServiceProvidersStore()
    await store.load()
    await store.load()
    expect(getJson).toHaveBeenCalledExactlyOnceWith('/tensense/ppps/service_providers')
  })

  it('waits for a read that is already running', async () => {
    let finish!: (value: typeof answer) => void
    vi.mocked(getJson).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const store = useServiceProvidersStore()
    void store.load()
    const second = store.load().then(() => store.countries.length)
    finish(answer)
    expect(await second).toBeGreaterThan(0)
    expect(getJson).toHaveBeenCalledTimes(1)
  })

  it('lists the countries by their names, in alphabetical order', async () => {
    const store = useServiceProvidersStore()
    await store.load()
    expect(store.countries).toEqual([
      { code: 'DE', name: 'Germany' },
      { code: 'US', name: 'United States' },
    ])
  })

  it("gives a country's providers in alphabetical order, and a provider's plans", async () => {
    const store = useServiceProvidersStore()
    await store.load()
    expect(store.providers('DE')).toEqual(['Aldi', 'Telekom'])
    expect(store.plans('DE', 'Telekom').map(({ apn }) => apn)).toEqual([
      'internet.telekom',
      'web.telekom',
    ])
    expect(store.providers('FR')).toEqual([])
  })

  it('says when the plans could not be read', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('offline'))
    const store = useServiceProvidersStore()
    await store.load()
    expect(store.file.error).not.toBeNull()
    expect(store.countries).toEqual([])
  })
})
