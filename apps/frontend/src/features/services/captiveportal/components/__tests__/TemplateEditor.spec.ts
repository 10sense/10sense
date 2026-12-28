import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { VFileInput } from 'vuetify/components'
import { httpError } from '@/tests/apiErrors'
import { hasUnsavedChanges } from '@/tests/unsavedChanges'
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
  setActivePinia(createPinia())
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
    dirty: () => hasUnsavedChanges(wrapper),
  }
}

describe('unsaved edits', () => {
  it('counts a changed name of a saved template', async () => {
    const { wrapper, dirty } = await open('t1')
    expect(dirty()).toBe(false)
    const name = wrapper.get('#captive-portal-template-name')
    await name.setValue('Hall')
    expect(dirty()).toBe(true)
    await name.setValue('Lobby')
    expect(dirty()).toBe(false)
  })

  it('counts a chosen file', async () => {
    const { wrapper, dirty } = await open()
    expect(dirty()).toBe(false)
    const input = wrapper.findComponent(VFileInput)
    input.vm.$emit('update:modelValue', new File(['zip'], 'page.zip'))
    await flushPromises()
    expect(dirty()).toBe(true)
    // What Vuetify gives for a cleared input.
    input.vm.$emit('update:modelValue', undefined)
    await flushPromises()
    expect(dirty()).toBe(false)
  })
})

it('says which zones use it only once the zones have loaded', async () => {
  expect((await open('t1')).wrapper.get('dl').text()).toBe('Used by–')

  setActivePinia(createPinia())
  const answer = vi.mocked(postSearch).getMockImplementation()!
  vi.mocked(postSearch).mockImplementation(async (path) => {
    if (!path.includes('template')) throw httpError(500)
    return answer(path)
  })
  expect((await open('t1')).wrapper.find('dl').exists()).toBe(false)
})

describe.each([
  ['save', { result: 'saved' }],
  ['removal', { result: 'deleted' }],
])('%s', (action, accepted) => {
  async function start() {
    let answer!: (value: unknown) => void
    vi.mocked(postJson).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const drawer = await open('t1')
    if (action === 'save') {
      await drawer.wrapper.get('#captive-portal-template-name').setValue('Hall')
      await drawer.wrapper.get('form').trigger('submit')
    } else drawer.wrapper.findComponent(ConfirmingButton).vm.$emit('confirm')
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
