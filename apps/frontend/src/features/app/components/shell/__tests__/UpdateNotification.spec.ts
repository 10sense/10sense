import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { UpdateNews } from '@/features/settings/updates/updateStatus'
import { useUpdateNewsStore } from '../../../stores/updateNewsStore'
import UpdateNotification from '../UpdateNotification.vue'

async function render(news: UpdateNews) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/dashboard')
  const pinia = createPinia()
  setActivePinia(pinia)
  useUpdateNewsStore().news = news
  return mount(UpdateNotification, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  })
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('UpdateNotification', () => {
  it('shows nothing without news', async () => {
    const wrapper = await render({ kind: 'none', version: '' })
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it.each([
    [{ kind: 'updates', version: '26.7.10' }, 'Updates to 26.7.10 are available to install'],
    [{ kind: 'updates', version: '' }, 'Updates are available to install'],
    [{ kind: 'upgrade', version: '27.1' }, 'Major release 27.1 is available to install'],
    [{ kind: 'upgrade', version: '' }, 'A new major release is available to install'],
  ] as const)('links %o to the update detail, with a badge', async (news, label) => {
    const link = (await render(news)).get('a')
    expect(link.attributes('href')).toBe('/settings/updates/status/update')
    expect(link.attributes('aria-label')).toBe(label)
    expect(link.attributes('title')).toBe(label)
    expect(link.get('.v-badge__badge').isVisible()).toBe(true)
  })

  it('links news of a release to the Status page, with another icon and no badge', async () => {
    const updates = (await render({ kind: 'updates', version: '26.7.10' })).get('a')
    const link = (await render({ kind: 'release', version: '26.7.10' })).get('a')
    expect(link.attributes('href')).toBe('/settings/updates/status')
    expect(link.attributes('aria-label')).toBe(
      'Release 26.7.10 is out. Check for updates to install it'
    )
    // Vuetify keeps a hidden badge (v-show).
    expect(link.find('.v-badge__badge').exists() && link.get('.v-badge__badge').isVisible()).toBe(
      false
    )
    expect(link.get('svg path').attributes('d')).not.toBe(updates.get('svg path').attributes('d'))
  })
})
