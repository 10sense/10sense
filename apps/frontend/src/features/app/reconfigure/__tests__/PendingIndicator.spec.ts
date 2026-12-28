import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { stubbedSlice } from '@/tests/reconfigureShell'
import { resizeWindow } from '@/tests/windowSize'
import PendingIndicator from '../PendingIndicator.vue'
import ReconfigureOrchestrator from '../ReconfigureOrchestrator.vue'

enableAutoUnmount(afterEach)

const notice = (what: string) => ({ severity: 'success' as const, message: { key: what } as never })

async function mountBar() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { render: () => null } }],
  })
  await router.push('/dashboard')
  const wrapper = mount(
    defineComponent({
      setup: () => () => h(ReconfigureOrchestrator, null, () => h(PendingIndicator)),
    }),
    { attachTo: document.body, global: { plugins: [router] } }
  )
  return { wrapper, router }
}

const indicator = () =>
  document.body.querySelector<HTMLButtonElement>('button[aria-haspopup]') ?? undefined
const menu = () => document.body.querySelector<HTMLElement>('.v-list')

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => (document.body.innerHTML = ''))

describe('PendingIndicator', () => {
  it('shows nothing while nothing is pending', async () => {
    stubbedSlice('apply:unbound')
    await mountBar()
    expect(indicator()).toBeUndefined()
  })

  it('counts the sources pending on any page', async () => {
    stubbedSlice('apply:unbound').mark()
    stubbedSlice('apply:kea').mark()
    stubbedSlice('apply:routes').mark()
    await mountBar()
    expect(indicator()!.getAttribute('title')).toBe('3 areas have changes to apply')
    expect(indicator()!.textContent?.trim()).toBe('3 Pending changes')
  })

  it('shows only the number on a phone, and still says what it counts', async () => {
    resizeWindow(390)
    stubbedSlice('apply:kea').mark()
    await mountBar()
    expect(indicator()!.textContent?.trim()).toBe('1 Pending changes')
    expect(indicator()!.querySelector('.d-sr-only')?.textContent).toBe('Pending changes')
    resizeWindow(1024)
  })

  it('says one area in the singular', async () => {
    stubbedSlice('apply:kea').mark()
    await mountBar()
    expect(indicator()!.getAttribute('title')).toBe('1 area has changes to apply')
  })

  it('lists the pages, each a link; a page of several sources has a subheading per source', async () => {
    stubbedSlice('apply:unbound').mark(notice('a'))
    stubbedSlice('apply:unbound-dnsbl').mark()
    stubbedSlice('apply:routes').mark()
    await mountBar()
    indicator()!.click()
    await flushPromises()
    expect(
      [...menu()!.querySelectorAll('.v-list-subheader')].map((e) => e.textContent?.trim())
    ).toEqual(['Unbound DNS'])
    const entries = [...menu()!.querySelectorAll('a')].map((a) => [
      a.textContent?.trim().replace(/\d+$/, ''),
      a.getAttribute('href'),
    ])
    expect(entries).toEqual([
      ['Records', '/services/unbound/overrides'],
      ['Blocklists', '/services/unbound/overrides'],
      ['Routes', '/routing/routes/static'],
    ])
  })

  it('marks a source whose apply failed', async () => {
    const kea = stubbedSlice('apply:kea', async () => ({ status: 'failed' }))
    kea.mark()
    await mountBar()
    await kea.apply()
    indicator()!.click()
    await flushPromises()
    expect(menu()!.textContent).toContain('failed')
  })
})
