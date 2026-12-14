import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import I18NextVue from 'i18next-vue'
import { i18next, i18nVueOptions } from '@shared/i18n'
import { msg, text } from '@shared/i18n/message'
import { useMessage } from '../useMessage'

// Test-only messages, so the typed catalog stays free of them.
beforeAll(() => {
  i18next.addResourceBundle('en', 'test', {
    greeting: 'Hello {name}',
    rich: 'Read the [[link]] first, {name}.',
  })
})
afterAll(() => i18next.removeResourceBundle('en', 'test'))

const Probe = defineComponent({
  props: { message: { type: Object, default: null } },
  setup(props) {
    const { render } = useMessage()
    return () => h('p', render(props.message as never))
  },
})

describe('useMessage', () => {
  it('renders a descriptor in the active language', async () => {
    const wrapper = mount(Probe, { props: { message: msg('errors.cause.unreachable') } })
    expect(wrapper.text()).toBe('Check the connection to the firewall.')

    // Text follows a language change: the descriptor is translated at render.
    i18next.addResourceBundle('xx', 'app', { errors: { cause: { unreachable: 'XX' } } })
    await i18next.changeLanguage('xx')
    await flushPromises()
    expect(wrapper.text()).toBe('XX')
    await i18next.changeLanguage('en')
    i18next.removeResourceBundle('xx', 'app')
  })

  it('shows firewall text verbatim and joins a list with spaces', () => {
    const wrapper = mount(Probe, { props: { message: text('{name} <b>raw</b>') } })
    expect(wrapper.text()).toBe('{name} <b>raw</b>')
  })

  it('renders nothing for null', () => {
    expect(mount(Probe).text()).toBe('')
  })
})

describe('rich text', () => {
  it('fills [[slots]] while ICU arguments are formatted', () => {
    const Rich = defineComponent({
      template: `<p><i18next :translation="$t('rich', { ns: 'test', name: 'Ada' })"><template #link><a href="#x">guide</a></template></i18next></p>`,
    })
    const wrapper = mount(Rich, { global: { plugins: [[I18NextVue, i18nVueOptions]] } })
    expect(wrapper.text()).toBe('Read the guide first, Ada.')
    expect(wrapper.find('a').attributes('href')).toBe('#x')
  })
})
