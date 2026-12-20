import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { downloadFile } from '@/lib/download'
import MigrationView from '../MigrationView.vue'
import type { MigrationKind } from '../../migration'

vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postJson: vi.fn(),
}))
vi.mock('@/lib/download', async (actual) => ({
  ...(await actual<typeof import('@/lib/download')>()),
  downloadFile: vi.fn(),
}))
enableAutoUnmount(afterEach)

/** Legacy rules left, by count endpoint. */
let counts: Record<string, number> = {}

beforeEach(() => {
  document.body.innerHTML = ''
  counts = { '/firewall/migration/count_rules': 2, '/firewall/migration/count_outbound': 1 }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => ({ status: 'ok', count: counts[path] }))
  vi.mocked(postJson).mockReset()
  vi.mocked(downloadFile).mockReset().mockResolvedValue(undefined)
})

async function mountView(kind: MigrationKind = 'rules') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)', component: { template: '<div />' } }],
  })
  await router.push(`/firewall/migration/${kind}`)
  const wrapper = mount(MigrationView, {
    props: { kind },
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return { wrapper, router }
}

const steps = (wrapper: Awaited<ReturnType<typeof mountView>>['wrapper']) =>
  wrapper
    .findAll('[role="list"] > [role="listitem"]')
    .map((item) => [
      item.get('.v-timeline-divider__dot').text(),
      item.findAll('a, button').map((control) => control.text()),
    ])

const button = (wrapper: Awaited<ReturnType<typeof mountView>>['wrapper'], label: string) =>
  wrapper.findAll('button').find((b) => b.text() === label)!

const confirm = async (label: string) => {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
  buttons.find((b) => b.textContent?.trim() === label)!.click()
  await flushPromises()
}

describe('MigrationView', () => {
  it("numbers upstream's steps for the firewall rules, the anti-lockout one included", async () => {
    const { wrapper } = await mountView()
    expect(wrapper.get('h2').text()).toBe('Move the legacy firewall rules to Rules')
    expect(steps(wrapper)).toEqual([
      ['1', ['Snapshots', 'Configuration history']],
      ['2', ['Advanced settings']],
      ['3', ['Export 2 rules as CSV']],
      ['4', ['Open Rules']],
      ['5', ['Remove all legacy firewall rules']],
    ])
    const links = wrapper.findAll('[role="list"] a').map((a) => a.attributes('href'))
    expect(links).toEqual([
      '/settings/backup/snapshots',
      '/settings/backup/history',
      '/firewall/settings/advanced',
      '/firewall/rules',
    ])
  })

  it('leaves the anti-lockout step out for the outbound NAT rules', async () => {
    const { wrapper } = await mountView('outbound')
    expect(steps(wrapper)).toEqual([
      ['1', ['Snapshots', 'Configuration history']],
      ['2', ['Export 1 rule as CSV']],
      ['3', ['Open Source NAT']],
      ['4', ['Remove all legacy outbound NAT rules']],
    ])
  })

  it('exports the CSV', async () => {
    const { wrapper } = await mountView()
    await button(wrapper, 'Export 2 rules as CSV').trigger('click')
    await flushPromises()
    expect(downloadFile).toHaveBeenCalledWith('/firewall/migration/download_rules', undefined, {
      fallbackName: 'legacy-rules.csv',
    })
  })

  it('removes the legacy rules once confirmed, and tells so with the way to their new page', async () => {
    vi.mocked(postJson).mockImplementation(async () => {
      counts['/firewall/migration/count_outbound'] = 0
      return { status: 'ok' }
    })
    const { wrapper } = await mountView('outbound')
    await button(wrapper, 'Remove all legacy outbound NAT rules').trigger('click')
    await flushPromises()
    expect(postJson).not.toHaveBeenCalled()
    await confirm('Remove')
    expect(postJson).toHaveBeenCalledWith('/firewall/migration/flush_outbound', {})
    const dialog = document.querySelector('[role="dialog"]')!
    expect(dialog.textContent).toContain('All legacy outbound NAT rules were removed.')
    expect(dialog.querySelector('.text-success')).not.toBeNull()
    expect(dialog.querySelector('a')!.getAttribute('href')).toBe('/firewall/nat/source-nat')
  })

  it('tells why the removal failed', async () => {
    vi.mocked(postJson).mockRejectedValue(new Error('boom'))
    const { wrapper } = await mountView()
    await button(wrapper, 'Remove all legacy firewall rules').trigger('click')
    await flushPromises()
    await confirm('Remove')
    const dialog = document.querySelector('[role="dialog"]')!
    expect(dialog.textContent).toContain('Could not remove the legacy firewall rules.')
    expect(dialog.querySelector('.text-error')).not.toBeNull()
    expect(dialog.querySelector('a')).toBeNull()
  })

  it('says when no legacy rules are left, with the way to their new page', async () => {
    counts['/firewall/migration/count_rules'] = 0
    const { wrapper } = await mountView()
    expect(wrapper.text()).toContain('No legacy firewall rules are left.')
    expect(wrapper.find('[role="list"]').exists()).toBe(false)
    expect(wrapper.get('a').attributes('href')).toBe('/firewall/rules')
  })
})
