import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createBootstrap } from 'bootstrap-vue-next'
import ApiNotice from '../ApiNotice.vue'

type Level = 'tab' | 'card' | 'control'

const mountNotice = (props: { level: Level; id?: string }, slot?: string) =>
  mount(ApiNotice, {
    props,
    slots: slot ? { default: slot } : {},
    global: { plugins: [createBootstrap()] },
  })

describe('ApiNotice', () => {
  it.each<[Level, string]>([
    [
      'tab',
      'OPNsense has no API for this page yet, so its settings cannot be shown or changed here.',
    ],
    ['card', 'OPNsense has no API for this yet, so it cannot be shown or changed here.'],
    ['control', 'OPNsense has no API for this yet.'],
  ])('says at %s level that there is no API', (level, text) => {
    const wrapper = mountNotice({ level })
    expect(wrapper.text()).toBe(text)
    expect(wrapper.isVisible()).toBe(true)
  })

  it.each<Level>(['tab', 'card', 'control'])(
    'is not announced as an alert at %s level',
    (level) => {
      const wrapper = mountNotice({ level })
      expect(wrapper.html()).not.toContain('role="alert"')
      expect(wrapper.html()).not.toContain('aria-live="assertive"')
    }
  )

  it('adds no live region and no tab stop next to a control', () => {
    const wrapper = mountNotice({ level: 'control' })
    expect(wrapper.find('[role], [aria-live], [tabindex]').exists()).toBe(false)
  })

  it.each<Level>(['tab', 'card', 'control'])(
    'can describe a disabled control by its id at %s level',
    (level) => {
      const wrapper = mount(
        {
          components: { ApiNotice },
          template: `<div>
            <button disabled aria-describedby="no-api">Run</button>
            <ApiNotice id="no-api" level="${level}" />
          </div>`,
        },
        { attachTo: document.body, global: { plugins: [createBootstrap()] } }
      )
      const id = wrapper.find('button').attributes('aria-describedby')!
      expect(document.getElementById(id)?.textContent).toContain('OPNsense has no API')
      wrapper.unmount()
    }
  )

  it('shows the slot instead of the default text', () => {
    const wrapper = mountNotice({ level: 'card' }, 'This drawer is read-only.')
    expect(wrapper.text()).toBe('This drawer is read-only.')
  })
})
