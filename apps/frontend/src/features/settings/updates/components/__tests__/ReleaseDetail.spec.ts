import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import info from '@/tests/fixtures/settings/core-firmware-info.handmade.json'
import none from '@/tests/fixtures/settings/core-firmware-status.json'
import { recordToasts, restoreConnection } from '@/tests/toasts'
import StatusView from '../../views/StatusView.vue'
import ReleaseDetail from '../ReleaseDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const TAB = '/settings/updates/status'
const releases = [
  { series: '26.1', version: '26.1.2', date: '2026-02-11' },
  { series: '25.7', version: '25.7.11', date: '2025-12-02' },
]

let answers: Record<string, unknown>

beforeEach(() => {
  answers = {
    '/core/firmware/info': { ...info, changelog: releases },
    '/core/firmware/status': none,
  }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => answers[path as string] ?? { status: 'ready', log: '' })
  vi.mocked(postJson).mockReset().mockResolvedValue({
    status: 'ok',
    version: '25.7.11',
    date: 'December 02, 2025',
    html: '<p>Fixes</p>',
  })
})

const Shell = defineComponent({
  render: () => [h('main', h(RouterView)), h(RouterView, { name: 'detail' })],
})

async function open(version: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: TAB, component: StatusView },
      {
        path: `${TAB}/edit/:id`,
        components: { default: StatusView, detail: ReleaseDetail },
        props: { detail: true },
      },
      { path: '/:p(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push(`${TAB}/edit/${version}`)
  const pinia = createPinia()
  setActivePinia(pinia)
  mount(Shell, { attachTo: document.body, global: { plugins: [pinia, router] } })
  await flushPromises()
}

const drawer = () => document.querySelector<HTMLElement>('.route-drawer')!
const text = () => drawer().textContent?.replace(/\s+/g, ' ') ?? ''

describe('Updates / Status / release drawer', () => {
  it('shows the date and series of the release, and reads its notes at once', async () => {
    await open('25.7.11')
    expect(drawer().querySelector('.route-drawer h2')?.textContent?.trim()).toBe('Release 25.7.11')
    expect([...drawer().querySelectorAll('dt')].map((dt) => dt.textContent?.trim())).toEqual([
      'Date',
      'Series',
    ])
    expect(text()).toContain('Dec 2, 2025')
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/firmware/changelog/{version}',
      {},
      { version: '25.7.11' }
    )
    expect(drawer().querySelector('.release-notes')?.textContent).toContain('Fixes')
    expect(text()).not.toContain('This release is installed.')
  })

  it('links the release to its page on GitHub, below the date and series, above the notes', async () => {
    await open('25.7.11')
    const link = [...drawer().querySelectorAll('a')].find((a) =>
      a.textContent?.includes('View this release on GitHub')
    )!
    expect(link.getAttribute('href')).toBe('https://github.com/opnsense/core/releases/tag/25.7.11')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    const following = (a: Node, b: Node) =>
      (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
    const list = drawer().querySelector('dl')!
    expect(list.classList).toContain('info-columns')
    expect(following(list, link)).toBe(true)
    expect(following(link, drawer().querySelector('.release-notes')!)).toBe(true)
  })

  it('says when the release is the installed one', async () => {
    await open('26.1.2')
    expect(text()).toContain('This release is installed.')
  })

  it('says in a toast when the notes could not be read, and reads them when the firewall answers', async () => {
    const { errors } = recordToasts()
    vi.mocked(postJson).mockRejectedValueOnce(new Error('down'))
    await open('25.7.11')
    expect(errors().join()).toContain('Could not load the release notes.')
    expect(text()).not.toContain('Could not load the release notes.')
    expect(text()).not.toContain('Loading')
    restoreConnection()
    await flushPromises()
    expect(drawer().querySelector('.release-notes')?.textContent).toContain('Fixes')
  })

  it('says in the drawer that the release could not be loaded when the list failed, the reason on the page', async () => {
    const { errors } = recordToasts()
    vi.mocked(getJson).mockImplementation(async (path) => {
      if ((path as string) === '/core/firmware/info') throw new Error('down')
      return (path as string) === '/core/firmware/status' ? none : { status: 'ready', log: '' }
    })
    await open('25.7.11')
    expect(errors()).toEqual([])
    // The page also has the live region of its job panel, which is empty.
    const onPage = [...document.querySelectorAll('main [role="alert"]')].map((a) => a.textContent)
    expect(onPage.join(' ')).toContain('Could not load the package information.')
    expect(text()).not.toContain('This entry was not found.')
    expect(text()).not.toContain('Could not load the package information.')
    expect(drawer().querySelector('[role="alert"]')?.textContent).toContain(
      'This entry could not be loaded.'
    )
    expect(postJson).not.toHaveBeenCalled()
  })

  it('says so when the release is not in the list', async () => {
    await open('20.1')
    expect(text()).toContain('This entry was not found.')
    expect(postJson).not.toHaveBeenCalled()
    expect(drawer().querySelector('dl')).toBeNull()
  })
})
