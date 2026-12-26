import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { INVALID_HINT, isHeld, saveButton, saveHint } from '@/tests/saveButton'
import { interfacesPaths } from '../../../paths'
import CaptureForm from '../CaptureForm.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), getFile: vi.fn() }))
enableAutoUnmount(afterEach)

const form = {
  packetcapture: {
    settings: {
      interface: {
        vtnet0: { value: 'vtnet0 [LAN]', selected: 0 },
        vtnet1: { value: 'vtnet1 [WAN]', selected: 0 },
      },
      description: '',
      promiscuous: '0',
      fam: { any: { value: 'Any', selected: 1 } },
      protocol_not: '0',
      protocol: { any: { value: 'any', selected: 1 } },
      host: '',
      port_not: '0',
      port: '',
      snaplen: '',
      count: '100',
    },
  },
}

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(form)
})

async function openDrawer() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`${interfacesPaths.packetCapture}/create`)
  mount(CaptureForm, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
}

const buttons = () => [...document.body.querySelectorAll<HTMLButtonElement>('.route-drawer button')]
const button = (label: string) => buttons().find((b) => b.textContent?.trim() === label)

describe('CaptureForm', () => {
  it('starts the capture instead of saving it', async () => {
    await openDrawer()
    // An interface must be chosen first, which Save's hint says.
    expect(saveButton().textContent).toContain('Start capture')
    expect(saveHint()).toBe(INVALID_HINT)
    button('Select all')!.click()
    await flushPromises()
    expect(button('Start capture')?.type).toBe('submit')
    expect(isHeld()).toBe(false)
    expect(button('Save')).toBeUndefined()
  })

  it('selects all the interfaces, and none again', async () => {
    await openDrawer()
    // The chosen interfaces show as badges, by their labels.
    const field = () => document.body.querySelector('.route-drawer .v-autocomplete')?.textContent
    expect(field()).not.toContain('vtnet0 [LAN]')
    button('Select all')!.click()
    await flushPromises()
    expect(field()).toContain('vtnet0 [LAN]')
    expect(field()).toContain('vtnet1 [WAN]')
    button('Clear selection')!.click()
    await flushPromises()
    expect(field()).not.toContain('vtnet0 [LAN]')
  })
})
