import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { VFileInput, VNavigationDrawer } from 'vuetify/components'
import { postJson, postSearch } from '@/lib/api'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import { servicesPaths } from '../../../paths'
import { useCaptivePortalTemplatesStore } from '../../stores/templates'
import TemplateEditor from '../TemplateEditor.vue'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  postJson: vi.fn(),
  postSearch: vi.fn(),
}))
enableAutoUnmount(afterEach)

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(postJson).mockReset()
  vi.mocked(postSearch)
    .mockReset()
    .mockImplementation(async (path) => ({
      rows: path.includes('template') ? [{ uuid: 't1', name: 'Lobby', fileid: 'f1' }] : [],
    }))
})

async function open(id?: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`${servicesPaths.captivePortalTemplates}/${id ? `edit/${id}` : 'create'}`)
  await useCaptivePortalTemplatesStore().list.load()
  const wrapper = mount(TemplateEditor, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return {
    wrapper,
    path: () => router.currentRoute.value.path,
    go: (path: string) => router.push(path),
    persistent: () => !!wrapper.findComponent(VNavigationDrawer).props('persistent'),
  }
}

describe('a click beside the drawer', () => {
  it('does not close it while the name of a saved template is changed', async () => {
    const { wrapper, persistent } = await open('t1')
    expect(persistent()).toBe(false)
    const name = wrapper.get('#captive-portal-template-name')
    await name.setValue('Hall')
    expect(persistent()).toBe(true)
    await name.setValue('Lobby')
    expect(persistent()).toBe(false)
  })

  it('does not close it while a file is chosen', async () => {
    const { wrapper, persistent } = await open()
    expect(persistent()).toBe(false)
    const input = wrapper.findComponent(VFileInput)
    input.vm.$emit('update:modelValue', new File(['zip'], 'page.zip'))
    await flushPromises()
    expect(persistent()).toBe(true)
    // What Vuetify gives for a cleared input.
    input.vm.$emit('update:modelValue', undefined)
    await flushPromises()
    expect(persistent()).toBe(false)
  })
})

describe.each([
  ['save', { result: 'saved' }],
  ['removal', { result: 'deleted' }],
])('%s', (action, accepted) => {
  async function start() {
    let answer!: (value: unknown) => void
    vi.mocked(postJson).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const drawer = await open('t1')
    if (action === 'save') await drawer.wrapper.get('form').trigger('submit')
    else drawer.wrapper.findComponent(ConfirmingButton).vm.$emit('confirm')
    await flushPromises()
    expect(postJson).toHaveBeenCalled()
    return {
      ...drawer,
      accept: async () => {
        answer(accepted)
        await flushPromises()
      },
    }
  }

  it('closes the drawer', async () => {
    const { path, accept } = await start()
    await accept()
    expect(path()).toBe(servicesPaths.captivePortalTemplates)
  })

  it('leaves the user where they went meanwhile', async () => {
    const { path, go, accept } = await start()
    await go('/elsewhere')
    await accept()
    expect(path()).toBe('/elsewhere')
  })
})
