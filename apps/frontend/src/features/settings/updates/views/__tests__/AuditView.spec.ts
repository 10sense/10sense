import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import info from '@/tests/fixtures/settings/core-firmware-info.handmade.json'
import { useFirmwareJobStore } from '../../stores/job'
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
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  const job = useFirmwareJobStore()
  const start = vi.spyOn(job, 'start').mockResolvedValue(true)
  return { wrapper, job, start }
}

const toggle = () => document.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!
/**
 * The menu's items, once it is open: they are rendered only then. A click while
 * the menu is still closing is ignored, hence the retries.
 */
async function menuItems() {
  await vi.waitFor(() => {
    if (toggle().getAttribute('aria-expanded') !== 'true') toggle().click()
    expect(document.querySelector('[role=menuitem]')).not.toBeNull()
  })
  return [...document.querySelectorAll<HTMLElement>('[role=menuitem]')]
}
const items = async () => (await menuItems()).map((b) => b.textContent?.trim())
const item = async (label: string) =>
  (await menuItems()).find((b) => b.textContent?.trim() === label)!

describe('Updates / Audit', () => {
  it('offers the audits of upstream in a menu', async () => {
    await mountView()
    expect(toggle().textContent?.trim()).toBe('Run an audit')
    expect(await items()).toEqual(['Cleanup', 'Connectivity', 'Health', 'Security'])
  })

  it.each([
    ['Cleanup', 'cleanup'],
    ['Connectivity', 'connection'],
    ['Health', 'health'],
    ['Security', 'audit'],
  ])('runs %s as a firmware job', async (label, action) => {
    const { start } = await mountView()
    const entry = await item(label)
    entry.click()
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
    const { job } = await mountView()
    job.status = 'running'
    await flushPromises()
    expect(toggle().disabled).toBe(true)
  })

  it('offers the upgrade log only while the firewall has one, and shows it', async () => {
    answers['/core/firmware/info'] = { ...info, product: { ...info.product, product_log: 1 } }
    const { wrapper, start } = await mountView()
    expect(await items()).toContain('Upgrade')
    const upgrade = await item('Upgrade')
    upgrade.click()
    await flushPromises()
    expect(start).not.toHaveBeenCalled()
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/firmware/log/{clear}',
      {},
      { clear: '0' },
      { retry: true }
    )
    expect(wrapper.text()).toContain('Upgrade log')
    expect(wrapper.get('pre').text()).toContain('Major OS version upgrade detected.')
  })

  it('clears the upgrade log, and offers it no more', async () => {
    answers['/core/firmware/info'] = { ...info, product: { ...info.product, product_log: 1 } }
    const { wrapper } = await mountView()
    const upgrade = await item('Upgrade')
    upgrade.click()
    await flushPromises()
    vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Clear')!
      .trigger('click')
    await flushPromises()
    expect(postJson).toHaveBeenLastCalledWith(
      '/core/firmware/log/{clear}',
      {},
      { clear: '1' },
      undefined
    )
    expect(wrapper.text()).not.toContain('Upgrade log')
    expect(await items()).not.toContain('Upgrade')
  })
})
