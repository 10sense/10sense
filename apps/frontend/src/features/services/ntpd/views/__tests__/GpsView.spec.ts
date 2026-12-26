import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { inShell } from '@/tests/reconfigureShell'
import { useNtpdSettingsStore } from '../../stores/settings'
import { isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { verified } from '@/tests/saveButton'
import GpsView from '../GpsView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

const list = (values: string[], selected: string[]) =>
  Object.fromEntries(values.map((v) => [v, { value: v, selected: selected.includes(v) ? 1 : 0 }]))

const gps = {
  type: list(['Generic', 'U-Blox', 'SureGPS', 'Custom'], ['Custom']),
  port: list(['', 'cuau0'], ['']),
  speed: list(['0', '16'], ['0']),
  nmea: list(['1', '2', '4', '8'], []),
  fudge1: '',
  fudge2: '',
  stratum: '3',
  prefer: '1',
  noselect: '0',
  flag1: '0',
  flag2: '1',
  flag3: '0',
  flag4: '0',
  subsec: '0',
  refid: 'GPS',
  initcmd: '',
}

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/services/network-time/gps')
  const wrapper = mount(inShell(GpsView), {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockResolvedValue({ settings: { ntpd: { gps } } })
})

describe('GpsView', () => {
  it('submits with Apply, which also restarts the service', async () => {
    const wrapper = await mountView()
    const labels = wrapper.findAll('button[type=submit]').map((b) => b.text())
    expect(labels).toEqual(['Apply'])
  })

  it('fills in the preset of the chosen GPS type, as upstream', async () => {
    const wrapper = await mountView()
    const select = wrapper.findComponent({ name: 'SelectField' })
    select.vm.$emit('update:modelValue', 'SureGPS')
    await flushPromises()
    expect(useNtpdSettingsStore().gps.form).toMatchObject({
      type: 'SureGPS',
      nmea: ['1'],
      speed: '16',
      fudge2: '0.407',
      stratum: '',
      refid: '',
      prefer: true,
      noselect: false,
      flag1: true,
      flag2: false,
      flag3: true,
    })
    expect(useNtpdSettingsStore().gps.form?.initcmd).toContain('$PMTK251,9600*17')
  })

  it('keeps exactly one of prefer and do-not-use checked', async () => {
    const wrapper = await mountView()
    await wrapper.find('#ntpd-gps-noselect').setValue(true)
    expect(useNtpdSettingsStore().gps.form).toMatchObject({
      prefer: false,
      noselect: true,
    })
    await wrapper.find('#ntpd-gps-prefer').setValue(true)
    expect(useNtpdSettingsStore().gps.form).toMatchObject({
      prefer: true,
      noselect: false,
    })
  })

  it('calculates an NMEA checksum in the Initialization card, closed at first', async () => {
    const wrapper = await mountView()
    const panel = panelOf(wrapper.get('#ntpd-gps-nmeastring').element)
    expect(isOpen(panel)).toBe(false)
    toggle(panel).click()
    await flushPromises()
    expect(isOpen(panel)).toBe(true)
    await wrapper.find('#ntpd-gps-nmeastring').setValue('PUBX,40,GGA,1,1,1,1,0,0')
    expect(wrapper.text()).toContain('Checksum: 5A')
  })

  it('opens the Initialization card when the firewall refuses its commands', async () => {
    const wrapper = await mountView()
    // The check passes; only the save is refused.
    vi.mocked(postJson).mockImplementation(async (path) =>
      String(path).includes('validate')
        ? { result: 'ok' }
        : { result: 'failed', validations: { 'settings.ntpd.gps.initcmd': 'Bad command.' } }
    )
    await wrapper.get('#ntpd-gps-refid').setValue('PPS')
    await verified()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Bad command.')
    expect(isOpen(panelOf(wrapper.get('#ntpd-gps-initcmd').element))).toBe(true)
  })
})
