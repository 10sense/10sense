import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import { postJson, postSearch } from '@/lib/api'
import searchFixture from '@/tests/fixtures/settings/cron-settings-search_jobs.handmade.json'
import { useJobsStore } from '../../../stores/scheduled-tasks/jobs'
import ScheduledTasksView from '../ScheduledTasksView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const path = '/settings/scheduled-tasks'

beforeEach(() => {
  localStorage.clear()
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
})

async function mountView() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(ScheduledTasksView, {
    attachTo: document.body,
    global: { plugins: [pinia, router, createBootstrap()] },
  })
  await flushPromises()
  return { wrapper, router, apply: useJobsStore().apply }
}

describe('ScheduledTasksView', () => {
  it('lists the jobs, each with a link to its drawer', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.get('caption').text()).toBe('Jobs')
    expect(wrapper.findAll('thead th').map((th) => [th.text(), th.attributes('scope')])).toEqual([
      ['Command', 'col'],
      ['Minutes', 'col'],
      ['Hours', 'col'],
      ['Description', 'col'],
    ])
    const cells = wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((c) => c.text()))
    expect(cells).toEqual([
      ['Automatic firmware update', '0', '3', 'Nightly update'],
      ['Update and reload intrusion detection rules', '0', '0', 'ids rule updates'],
      ['acmeclient cron-auto-renew', '*/15', '*', 'Renew certificates'],
    ])
    const rowHeader = wrapper.get('tbody th')
    expect(rowHeader.attributes('scope')).toBe('row')
    expect(rowHeader.get('a').attributes('href')).toBe(
      `${path}/edit/${searchFixture.rows[0]!.uuid}`
    )
  })

  it('opens the drawer on a click on a row', async () => {
    const { wrapper, router } = await mountView()
    await wrapper.get('tbody td').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(`${path}/edit/${searchFixture.rows[0]!.uuid}`)
  })

  it('offers to add a job, and has no Save', async () => {
    const { wrapper } = await mountView()
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add job')
    expect(add?.attributes('href')).toBe(`${path}/create`)
    expect(wrapper.findAll('button').map((b) => b.text())).not.toContain('Save')
  })

  it('offers to apply pending changes, until they are applied', async () => {
    const { wrapper, apply } = await mountView()
    const button = () => wrapper.findAll('button').find((b) => b.text() === 'Apply changes')
    expect(button()).toBeUndefined()
    apply.mark()
    await flushPromises()

    vi.mocked(postJson).mockResolvedValueOnce({ status: 'failed' })
    await button()!.trigger('click')
    await flushPromises()
    expect(wrapper.get('.alert-danger').text()).not.toBe('')
    expect(button()).toBeDefined()

    await button()!.trigger('click')
    await flushPromises()
    expect(vi.mocked(postJson).mock.calls).toEqual(Array(2).fill(['/cron/service/reconfigure']))
    expect(button()).toBeUndefined()
    expect(wrapper.find('.alert-danger').exists()).toBe(false)
  })

  it('says that there are no jobs', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [] })
    const { wrapper } = await mountView()
    expect(wrapper.text()).toContain('There are no jobs.')
  })

  it('shows a failed load, not an empty list', async () => {
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('down'))
    const { wrapper } = await mountView()
    expect(wrapper.get('[role="alert"]').text()).toContain('Could not load the jobs.')
    expect(wrapper.text()).not.toContain('There are no jobs.')

    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Nightly update')
  })
})
