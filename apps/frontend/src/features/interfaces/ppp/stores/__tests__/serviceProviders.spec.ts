import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getFile } from '@/lib/api'
import { parseServiceProviders, planSettings, useServiceProvidersStore } from '../serviceProviders'

vi.mock('@/lib/api', () => ({ getFile: vi.fn() }))

/** The shape of core's serviceproviders.xml, cut down. */
const xml = `<?xml version="1.0"?>
<!DOCTYPE serviceproviders SYSTEM "serviceproviders.2.dtd">
<serviceproviders format="2.0">
  <country code="de">
    <provider>
      <name>Telekom</name>
      <gsm>
        <network-id mcc="262" mnc="01"/>
        <apn value="internet.telekom">
          <usage type="internet"/>
          <name xml:lang="de">Internet (de)</name>
          <name>Internet</name>
          <username>telekom</username>
          <password>tm</password>
        </apn>
        <apn value="mms.telekom">
          <usage type="mms"/>
          <name>MMS</name>
        </apn>
        <apn value="web.telekom">
          <name>Web</name>
        </apn>
      </gsm>
    </provider>
    <provider>
      <name>Aldi</name>
      <gsm><apn value="internet.eplus.de"><usage type="internet"/></apn></gsm>
    </provider>
    <provider>
      <name>Only MMS</name>
      <gsm><apn value="mms.example"><usage type="mms"/></apn></gsm>
    </provider>
  </country>
  <country code="us">
    <provider>
      <name>Sprint</name>
      <cdma><username>user</username><password>pass</password><sid value="1"/></cdma>
    </provider>
  </country>
  <country code="at">
    <provider><name>Nothing</name></provider>
  </country>
</serviceproviders>`

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getFile)
    .mockReset()
    .mockResolvedValue({ blob: new Blob([xml]), contentType: 'application/xml', disposition: '' })
})

describe('parseServiceProviders', () => {
  const countries = parseServiceProviders(xml)

  it('reads the countries that have providers, by their codes in capitals', () => {
    expect(countries.map(({ code }) => code)).toEqual(['DE', 'US'])
  })

  it('reads the access points for the internet, one without a usage among them', () => {
    const telekom = countries[0]!.providers.find(({ name }) => name === 'Telekom')!
    expect(telekom.plans).toEqual([
      {
        name: 'Internet',
        apn: 'internet.telekom',
        username: 'telekom',
        password: 'tm',
        cdma: false,
      },
      { name: 'Web', apn: 'web.telekom', username: '', password: '', cdma: false },
    ])
  })

  it('names a plan by its access point, or a CDMA network by its provider', () => {
    expect(countries[0]!.providers.find(({ name }) => name === 'Aldi')!.plans[0]!.name).toBe(
      'internet.eplus.de'
    )
    expect(countries[1]!.providers[0]!.plans).toEqual([
      { name: 'Sprint', apn: '', username: 'user', password: 'pass', cdma: true },
    ])
  })

  it('leaves out a provider without a plan for the internet', () => {
    expect(countries[0]!.providers.map(({ name }) => name)).toEqual(['Telekom', 'Aldi'])
  })

  it('refuses what is not XML', () => {
    expect(() => parseServiceProviders('<serviceproviders>')).toThrow()
  })
})

describe('planSettings', () => {
  it('dials *99# with the access point on GSM, #777 without one on CDMA', () => {
    const [de, us] = parseServiceProviders(xml)
    expect(planSettings(de!.providers[0]!.plans[0]!)).toEqual({
      phone: '*99#',
      apn: 'internet.telekom',
      username: 'telekom',
      password: 'tm',
    })
    expect(planSettings(us!.providers[0]!.plans[0]!)).toMatchObject({ phone: '#777', apn: '' })
  })
})

describe('service providers store', () => {
  it('reads the file once, from the plugin', async () => {
    const store = useServiceProvidersStore()
    await store.load()
    await store.load()
    expect(getFile).toHaveBeenCalledTimes(1)
    expect(getFile).toHaveBeenCalledWith('/tensense/ppps/service_providers')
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

  it('says when the file could not be read', async () => {
    vi.mocked(getFile).mockRejectedValue(new Error('offline'))
    const store = useServiceProvidersStore()
    await store.load()
    expect(store.file.error).not.toBeNull()
    expect(store.countries).toEqual([])
  })
})
