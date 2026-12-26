import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, onMounted, ref, type Component } from 'vue'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { text } from '@shared/i18n/message'
import { settingsFormSlice, type SaveOutcome, type SettingsFormSlice } from '@/store/slices'
import { framePerPage } from '../../composables/pageFrame'
import { tabSampleKey } from '../apiNotice'
import { answerLeave, installLeaveGuard, isAskingToLeave } from '../../leaveGuard'
import SettingsForm from '../SettingsForm.vue'

enableAutoUnmount(afterEach)

const read = vi.fn<() => Promise<{ form: { name: string }; options: null }>>()
const write = vi.fn<() => Promise<SaveOutcome>>()
let slice: SettingsFormSlice<{ name: string }>
let router: Router
/** The tab shows samples (`TabPage`). */
const sample = ref(false)
const path = () => router.currentRoute.value.path
const field = () => document.querySelector<HTMLInputElement>('#name')

async function go(to: string) {
  void router.push(to)
  await flushPromises()
}
async function edit() {
  field()!.value = 'edited'
  field()!.dispatchEvent(new Event('input'))
  await flushPromises()
}

/** A page of tabs as the features build it (`pageRoutes`): its frame, the tabs and their drawers. */
beforeEach(async () => {
  document.body.innerHTML = ''
  sample.value = false
  read.mockReset().mockImplementation(async () => ({ form: { name: 'saved' }, options: null }))
  write.mockReset().mockResolvedValue({ saved: true })
  const error = text('Failed.')
  slice = settingsFormSlice({
    errors: { load: error, save: error, rejected: error },
    saved: 'common.save',
    id: 'test',
    read,
    write,
  })
  const Tab = defineComponent({
    // A generic component is not assignable to Component.
    components: { SettingsForm: SettingsForm as unknown as Component },
    setup() {
      onMounted(() => void slice.load())
      return { slice }
    },
    template: `
      <SettingsForm :form="slice" id-prefix="test">
        <template #default="{ form }"><input id="name" v-model="form.name" /></template>
      </SettingsForm>`,
  })
  const Frame = defineComponent({
    render: () => [h(RouterView), h(RouterView, { name: 'detail' })],
  })
  const Drawer = { template: '<p id="drawer" />' }
  const tab = async () => Tab
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/page',
        components: { default: framePerPage(async () => ({ default: Frame }), {}) },
        children: [
          { path: '/page/tab', components: { default: tab } },
          {
            path: '/page/tab/edit/:id',
            components: { default: tab, detail: async () => Drawer },
            props: { detail: true },
          },
          { path: '/page/other', components: { default: async () => ({ render: () => null }) } },
        ],
      },
    ],
  })
  installLeaveGuard(router)
  await router.push('/page/tab')
  mount(defineComponent({ render: () => h(RouterView) }), {
    attachTo: document.body,
    global: {
      plugins: [router],
      provide: { [tabSampleKey as symbol]: computed(() => sample.value) },
    },
  })
  await flushPromises()
})
afterEach(() => answerLeave(false))

it('asks before unsaved edits go with the tab, and keeps them', async () => {
  await edit()
  await go('/page/other')
  expect(isAskingToLeave.value).toBe(true)
  answerLeave(false)
  await flushPromises()
  expect(path()).toBe('/page/tab')
  expect(field()!.value).toBe('edited')
})

it('does not ask when a drawer opens over the tab or closes, and keeps the edits', async () => {
  await edit()
  for (const to of ['/page/tab/edit/a', '/page/tab/edit/b', '/page/tab']) {
    await go(to)
    expect(path()).toBe(to)
    expect(field()!.value).toBe('edited')
  }
  // From a drawer the tab can be left too.
  await go('/page/tab/edit/a')
  await go('/page/other')
  expect(isAskingToLeave.value).toBe(true)
})

it('does not ask without edits, or once they are saved', async () => {
  await go('/page/other')
  await go('/page/tab')
  await edit()
  document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
  expect(write).toHaveBeenCalledOnce()
  await go('/page/other')
  expect(path()).toBe('/page/other')
})

it('does not ask about edits of an earlier visit, which the load replaces', async () => {
  await edit()
  await go('/page/other')
  answerLeave(true)
  await flushPromises()
  read.mockReturnValue(new Promise(() => {}))
  await go('/page/tab')
  await go('/page/other')
  expect(isAskingToLeave.value).toBe(false)
  expect(path()).toBe('/page/other')
})

it('does not ask about edits of samples, which cannot be saved', async () => {
  sample.value = true
  await edit()
  await go('/page/other')
  expect(isAskingToLeave.value).toBe(false)
  expect(path()).toBe('/page/other')
})
