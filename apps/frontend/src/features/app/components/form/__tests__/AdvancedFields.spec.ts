import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import FormCard from '@/features/app/components/record/FormCard.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import AdvancedFields from '../AdvancedFields.vue'

enableAutoUnmount(afterEach)

const slots = { default: '<input id="field" />' }
const mountFields = (props: InstanceType<typeof AdvancedFields>['$props'] = {}) =>
  mount(AdvancedFields, { props, slots, attachTo: document.body })
const field = () => document.getElementById('field')!

describe('AdvancedFields', () => {
  it('is closed at first, with its fields rendered but not visible', async () => {
    const wrapper = mountFields()
    const button = wrapper.get('h3 > button')
    expect(button.text()).toBe('Advanced')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(wrapper.get('#field').isVisible()).toBe(false)
    expect(document.getElementById(button.attributes('aria-controls')!)!.contains(field())).toBe(
      true
    )
    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('#field').isVisible()).toBe(true)
    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('false')
  })

  it('opens when a field needs attention, and closes only once it does not', async () => {
    const wrapper = mountFields()
    const panel = panelOf(field())
    await wrapper.setProps({ attention: true })
    expect(isOpen(panel)).toBe(true)
    await wrapper.get('button').trigger('click')
    expect(isOpen(panel)).toBe(true)
    await wrapper.setProps({ attention: false })
    expect(isOpen(panel)).toBe(true)
    await wrapper.get('button').trigger('click')
    expect(isOpen(panel)).toBe(false)
  })

  it('opens at once for a field that needs attention from the start', () => {
    mountFields({ attention: true })
    expect(isOpen(panelOf(field()))).toBe(true)
  })

  it('tells while closed how many fields are customized', async () => {
    const wrapper = mountFields({ customized: 3 })
    expect(wrapper.get('button').text()).toContain('3 customized')
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('button').text()).toBe('Advanced')
    await wrapper.get('button').trigger('click')
    await wrapper.setProps({ customized: 0 })
    expect(wrapper.get('button').text()).toBe('Advanced')
  })

  it('is not there without a field to show', () => {
    expect(mountFields({ shown: false }).find('button').exists()).toBe(false)
  })
})

describe('a collapsible card', () => {
  it('opens and closes a form card by its title', async () => {
    const wrapper = mount(FormCard, {
      props: { title: 'Priority', collapsible: true, customized: 1 },
      slots,
      attachTo: document.body,
    })
    expect(wrapper.findAll('h3')).toHaveLength(1)
    expect(toggle(panelOf(field())).textContent).toContain('Priority')
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('#field').isVisible()).toBe(true)
    await wrapper.setProps({ shown: false })
    expect(wrapper.find('.form-card').exists()).toBe(false)
  })

  it('is a plain form card otherwise', () => {
    const wrapper = mount(FormCard, { props: { title: 'Mapping' }, slots })
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.get('h3').text()).toBe('Mapping')
  })

  it('names a settings card by its title, without the hint', () => {
    const wrapper = mount(SettingsCard, {
      props: { title: 'Statistics', description: 'What to log.', collapsible: true, customized: 2 },
      slots,
      attachTo: document.body,
    })
    const card = wrapper.get('fieldset')
    const named = (attribute: string) =>
      document.getElementById(card.attributes(attribute)!)!.textContent!.trim()
    expect(named('aria-labelledby')).toBe('Statistics')
    expect(named('aria-describedby')).toBe('What to log.')
    expect(wrapper.get('h2 > button').attributes('aria-expanded')).toBe('false')
  })
})
