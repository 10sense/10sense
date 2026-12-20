import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { UpdateAvailability } from '@/features/settings/updates/updateStatus'
import { useUpdateAvailabilityStore } from '../../../stores/updateAvailabilityStore'
import UpdateNotification from '../UpdateNotification.vue'

async function render(availability: UpdateAvailability) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/dashboard')
  const pinia = createPinia()
  setActivePinia(pinia)
  useUpdateAvailabilityStore().availability = availability
  return mount(UpdateNotification, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  })
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('UpdateNotification', () => {
  it('names its button in a tooltip, not a title', async () => {
    const link = (await render({ kind: 'updates', version: '26.7.10' })).get('a')
    expect(link.attributes('title')).toBeUndefined()
    await link.trigger('mouseenter')
    await vi.waitFor(() =>
      expect(document.querySelector('.v-tooltip')?.textContent).toBe(
        'Updates to 26.7.10 are available to install'
      )
    )
  })

  it('shows nothing when nothing is available', async () => {
    const wrapper = await render({ kind: 'none', version: '' })
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it.each([
    [{ kind: 'updates', version: '26.7.10' }, 'Updates to 26.7.10 are available to install'],
    [{ kind: 'updates', version: '' }, 'Updates are available to install'],
    [{ kind: 'upgrade', version: '27.1' }, 'Major release 27.1 is available to install'],
    [{ kind: 'upgrade', version: '' }, 'A new major release is available to install'],
  ] as const)('links %o to the update detail, with a badge', async (availability, label) => {
    const wrapper = await render(availability)
    const link = wrapper.get('a')
    expect(link.attributes('href')).toBe('/settings/updates/status/update')
    expect(link.attributes('aria-label')).toBe(label)
    // The dot is a polite status that says the same.
    const dot = wrapper.get('.v-badge__badge')
    expect(dot.isVisible()).toBe(true)
    expect(dot.attributes('aria-label')).toBe(label)
  })

  it('links a newer release to the Status page, with another icon and no badge', async () => {
    const updates = (await render({ kind: 'updates', version: '26.7.10' })).get('a')
    const wrapper = await render({ kind: 'release', version: '26.7.10' })
    const link = wrapper.get('a')
    expect(link.attributes('href')).toBe('/settings/updates/status?check=1')
    expect(link.attributes('aria-label')).toBe('Release 26.7.10 is out. Check for updates now')
    // Vuetify keeps a hidden badge (v-show).
    const dot = wrapper.find('.v-badge__badge')
    expect(dot.exists() && dot.isVisible()).toBe(false)
    expect(link.get('svg path').attributes('d')).not.toBe(updates.get('svg path').attributes('d'))
  })

  it('links an unchecked status to a check, least prominent, with a third icon', async () => {
    const updates = (await render({ kind: 'updates', version: '' })).get('a')
    const release = (await render({ kind: 'release', version: '26.7.10' })).get('a')
    const link = (await render({ kind: 'unchecked', version: '' })).get('a')
    expect(link.attributes('href')).toBe('/settings/updates/status?check=1')
    expect(link.attributes('aria-label')).toBe(
      'Updates have not been checked for. Check for updates now'
    )
    expect(link.get('.v-icon').classes()).toContain('text-medium-emphasis')
    const path = link.get('svg path').attributes('d')
    expect(path).not.toBe(updates.get('svg path').attributes('d'))
    expect(path).not.toBe(release.get('svg path').attributes('d'))
  })
})
