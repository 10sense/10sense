import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import DangerZoneSection from '../DangerZoneSection.vue'

enableAutoUnmount(afterEach)

const mountZone = (
  props: { title: string; description?: string } = { title: 'Danger zone' },
  slots: Record<string, string> = {}
) =>
  mount(DangerZoneSection, {
    props,
    slots: { actions: '<button>Remove it</button>', ...slots },
  })

describe('DangerZoneSection', () => {
  it('renders its own title, after a warning icon, and names the frame by it', () => {
    const wrapper = mountZone()
    const heading = wrapper.get('h2')
    expect(heading.text()).toBe('Danger zone')
    expect(heading.classes()).toContain('text-error')
    // The icon comes first, inside the heading, and is not read out.
    const icon = heading.element.firstElementChild!
    expect(icon.classList).toContain('v-icon')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(wrapper.attributes('aria-labelledby')).toBe(heading.attributes('id'))
    expect(wrapper.classes()).toContain('danger-zone')
  })

  it('shows the buttons, and no description without one', () => {
    const wrapper = mountZone()
    expect(wrapper.get('button').text()).toBe('Remove it')
    expect(wrapper.find('p').exists()).toBe(false)
  })

  it('shows a description given as a prop or as markup', () => {
    expect(
      mountZone({ title: 'Danger zone', description: 'Cannot be undone.' }).get('p').text()
    ).toBe('Cannot be undone.')
    const markup = mountZone(
      { title: 'Danger zone' },
      { description: '<strong>Defined by the system.</strong>' }
    )
    expect(markup.get('p strong').text()).toBe('Defined by the system.')
  })

  it('puts title, description, the default slot and the buttons in that order', () => {
    const wrapper = mountZone(
      { title: 'one', description: 'two' },
      { default: '<div role="alert">three</div>', actions: '<button>four</button>' }
    )
    expect(wrapper.text()).toMatch(/one\s*two\s*three\s*four/)
  })
})
