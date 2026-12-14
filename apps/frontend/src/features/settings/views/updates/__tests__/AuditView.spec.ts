import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createBootstrap } from 'bootstrap-vue-next'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import info from '@/tests/fixtures/settings/core-firmware-info.handmade.json'
import { useFirmwareJobStore } from '../../../stores/updates/job'
import AuditView from '../AuditView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

let answers: Record<string, unknown>

beforeEach(() => {
  answers = { '/core/firmware/info': info }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => answers[path as string] ?? { status: 'ready', log: '' })
  vi.mocked(postJson)
    .mockReset()
    .mockResolvedValue({ status: 'ok', log: 'Major OS version upgrade detected.' })
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/settings/updates/audit')
  const wrapper = mount(AuditView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router, createBootstrap()] },
  })
  await flushPromises()
  const job = useFirmwareJobStore()
  const start = vi.spyOn(job, 'start').mockResolvedValue(true)
  return { wrapper, job, start }
}

const items = () =>
  [...document.querySelectorAll<HTMLButtonElement>('.dropdown-menu button')].map((b) =>
    b.textContent?.trim()
  )
const item = (label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('.dropdown-menu button')].find(
    (b) => b.textContent?.trim() === label
  )!

describe('Updates / Audit', () => {
  it('offers the audits of upstream in a menu', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.get('.dropdown-toggle').text()).toBe('Run an audit')
    expect(items()).toEqual(['Cleanup', 'Connectivity', 'Health', 'Security'])
  })

  it.each([
    ['Cleanup', 'cleanup'],
    ['Connectivity', 'connection'],
    ['Health', 'health'],
    ['Security', 'audit'],
  ])('runs %s as a firmware job', async (label, action) => {
    const { start } = await mountView()
    item(label).click()
    await flushPromises()
    expect(start).toHaveBeenCalledExactlyOnceWith(action)
  })

  it('shows the output of the job below the menu', async () => {
    const { wrapper, job } = await mountView()
    job.action = 'audit'
    job.status = 'done'
    job.log = '***GOT REQUEST TO AUDIT SECURITY***\n1 problem(s) in 1 package(s) found.'
    await flushPromises()
    expect(wrapper.get('pre').text()).toContain('1 problem(s) in 1 package(s) found.')
    expect(wrapper.text()).toContain('Output shown here for diagnostic purposes.')
  })

  it('disables the menu while a job runs', async () => {
    const { wrapper, job } = await mountView()
    job.status = 'running'
    await flushPromises()
    expect(wrapper.get('.dropdown-toggle').attributes('disabled')).toBeDefined()
  })

  it('offers the upgrade log only while the firewall has one, and shows it', async () => {
    answers['/core/firmware/info'] = { ...info, product: { ...info.product, product_log: 1 } }
    const { wrapper, start } = await mountView()
    expect(items()).toContain('Upgrade')
    item('Upgrade').click()
    await flushPromises()
    expect(start).not.toHaveBeenCalled()
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/firmware/log/{clear}',
      {},
      { clear: '0' }
    )
    expect(wrapper.text()).toContain('Upgrade log')
    expect(wrapper.get('pre').text()).toContain('Major OS version upgrade detected.')
  })

  it('clears the upgrade log, and offers it no more', async () => {
    answers['/core/firmware/info'] = { ...info, product: { ...info.product, product_log: 1 } }
    const { wrapper } = await mountView()
    item('Upgrade').click()
    await flushPromises()
    vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Clear')!
      .trigger('click')
    await flushPromises()
    expect(postJson).toHaveBeenLastCalledWith('/core/firmware/log/{clear}', {}, { clear: '1' })
    expect(wrapper.text()).not.toContain('Upgrade log')
    expect(items()).not.toContain('Upgrade')
  })
})
