import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { inShell } from '@/tests/reconfigureShell'
import { isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import FormFields from '@/features/app/components/form/FormFields.vue'
import { verified } from '@/tests/saveButton'
import { settingsFields } from '../../fields'
import { useIdsSettingsStore } from '../../stores/settings'
import SettingsView from '../SettingsView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const list = (values: string[], selected: string) =>
  Object.fromEntries(values.map((v) => [v, { value: v, selected: v === selected ? 1 : 0 }]))

/** The model's defaults, but for the home networks' order and two values. */
const general = {
  enabled: '0',
  mode: list(['pcap', 'netmap', 'divert'], 'pcap'),
  promisc: '0',
  interfaces: list(['lan', 'wan'], 'wan'),
  divert_listeners: '1',
  MPMAlgo: list(['', 'ac'], ''),
  detect: { Profile: list(['', 'custom'], ''), toclient_groups: '', toserver_groups: '' },
  homenet: '10.0.0.0/8,192.168.0.0/16,172.16.0.0/12',
  defaultPacketSize: '',
  syslog: '0',
  syslog_eve: '0',
  verbosity: list(['', 'v', 'vv'], 'vv'),
  AlertLogrotate: list(['W0D23', 'D0'], 'W0D23'),
  AlertSaveLogs: '4',
  LogPayload: '1',
  eveLog: {
    http: { enable: '0', extended: '0', dumpAllHeaders: list(['', 'both'], '') },
    tls: { enable: '0', extended: '0', sessionResumption: '0', custom: list(['ja3'], '') },
    quic: { enable: '0' },
  },
}

const field = (key: string) => document.getElementById(`ids-settings-general.${key}`)!
const panel = (key: string) => panelOf(field(key))

let view: VueWrapper
beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset()
  vi.mocked(getJson).mockReset().mockResolvedValue({ ids: { general } })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/services/intrusion-detection/settings')
  view = mount(inShell(SettingsView), { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
})

describe('SettingsView', () => {
  it('places every field once', () => {
    const placed = view.findAllComponents(FormFields).flatMap((fields) => fields.props('keys'))
    expect(placed.sort()).toEqual(settingsFields.map(({ key }) => key).sort())
  })

  it('has two panels, closed at first, without fields that do not apply', () => {
    expect([...document.querySelectorAll('.v-expansion-panel')].map(isOpen)).toEqual([false, false])
    expect(field('MPMAlgo').closest('.v-expansion-panel')).toBeNull()
    expect(field('divert_listeners')).toBeNull()
    expect(field('detect.toclient_groups')).toBeNull()
  })

  it('tells how many advanced fields differ from the defaults', async () => {
    expect(toggle(panel('homenet')).textContent).not.toContain('customized')
    // The verbosity has no default in the spec: it does not count.
    expect(toggle(panel('verbosity')).textContent).toContain('1 customized')
    useIdsSettingsStore().form.form!['general.LogPayload'] = false
    await flushPromises()
    expect(toggle(panel('verbosity')).textContent).not.toContain('customized')
  })

  it('opens the panel of a field that is required and empty, and only that one', async () => {
    useIdsSettingsStore().form.form!['general.homenet'] = []
    await flushPromises()
    expect(isOpen(panel('homenet'))).toBe(true)
    expect(isOpen(panel('verbosity'))).toBe(false)
  })

  it('shows the group sizes in the panel with the Custom profile', async () => {
    useIdsSettingsStore().form.form!['general.detect.Profile'] = 'custom'
    await flushPromises()
    expect(field('detect.toclient_groups').closest('.v-expansion-panel')).toBe(panel('homenet'))
  })

  it('saves the advanced values of closed panels', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'saved' })
    field('syslog').click()
    await verified()
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith('/ids/settings/set', {
      ids: { general: expect.objectContaining({ syslog: '1', verbosity: 'vv', LogPayload: '1' }) },
    })
  })
})
