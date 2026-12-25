import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postJson, postSearch } from '@/lib/api'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import { servicesPaths } from '../../../paths'
import { useCaptivePortalSessionsStore } from '../../stores/sessions'
import SessionDetail from '../SessionDetail.vue'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  postJson: vi.fn(),
  postSearch: vi.fn(),
}))
enableAutoUnmount(afterEach)

const row = {
  sessionId: 's1',
  zoneid: '0',
  userName: 'ann',
  ipAddress: '10.0.0.5',
  ipAddresses: [],
  macAddress: '',
  startTime: 1,
  last_accessed: 1,
  bytes_in: 0,
  bytes_out: 0,
}

let accept: () => Promise<void>
beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({ rows: [row] })
  vi.mocked(postJson)
    .mockReset()
    .mockReturnValue(
      new Promise((resolve) => {
        accept = async () => {
          resolve({ terminateCause: 'Admin-Reset' })
          await flushPromises()
        }
      })
    )
})

/** The drawer of a session that is being disconnected. */
async function disconnecting() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`${servicesPaths.captivePortalSessions}/view/s1`)
  await useCaptivePortalSessionsStore().list.load()
  const wrapper = mount(SessionDetail, {
    props: { id: 's1' },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  wrapper.findComponent(ConfirmingButton).vm.$emit('confirm')
  await flushPromises()
  expect(postJson).toHaveBeenCalled()
  return router
}

it('closes once the session is disconnected', async () => {
  const router = await disconnecting()
  await accept()
  expect(router.currentRoute.value.path).toBe(servicesPaths.captivePortalSessions)
})

it('leaves the user where they went during the disconnect', async () => {
  const router = await disconnecting()
  await router.push('/elsewhere')
  await accept()
  expect(router.currentRoute.value.path).toBe('/elsewhere')
})
