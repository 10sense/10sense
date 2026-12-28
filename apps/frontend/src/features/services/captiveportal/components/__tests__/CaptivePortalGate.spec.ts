import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { postSearch } from '@/lib/api'
import { httpError } from '@/tests/apiErrors'
import { useCaptivePortalZonesStore } from '../../stores/zones'
import CaptivePortalGate from '../CaptivePortalGate.vue'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  postSearch: vi.fn(),
}))
enableAutoUnmount(afterEach)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postSearch).mockReset().mockResolvedValue({ rows: [] })
})

async function open() {
  mount(CaptivePortalGate, { global: { stubs: { RouterLink: true } } })
  await flushPromises()
}

it('asks for the zones once, and again after a reload that failed', async () => {
  const { list } = useCaptivePortalZonesStore()
  await open()
  await open()
  expect(postSearch).toHaveBeenCalledOnce()

  vi.mocked(postSearch).mockRejectedValueOnce(httpError(500))
  await list.load()
  expect(list.error).not.toBeNull()
  await open()
  expect(postSearch).toHaveBeenCalledTimes(3)
  expect(list.error).toBeNull()
})
