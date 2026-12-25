import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import SectionCard from '@/features/app/components/SectionCard.vue'
import { cardFrameKey } from '../../cardFrame'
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

/** As in a drawer, whose frame makes the cards' headings small. */
const inDrawer = { provide: { [cardFrameKey as symbol]: 'drawer' } }

describe('a collapsible card', () => {
  it('opens and closes a form card by its title', async () => {
    const wrapper = mount(SectionCard, {
      props: { title: 'Priority', collapsible: true, customized: 1 },
      slots,
      global: inDrawer,
      attachTo: document.body,
    })
    expect(wrapper.findAll('h3')).toHaveLength(1)
    expect(toggle(panelOf(field())).textContent).toContain('Priority')
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('#field').isVisible()).toBe(true)
    await wrapper.setProps({ shown: false })
    expect(wrapper.find('.section-card').exists()).toBe(false)
  })

  it('is a plain card otherwise: a small heading in a drawer, a large one on a page', () => {
    const wrapper = mount(SectionCard, { props: { title: 'Mapping' }, slots, global: inDrawer })
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.get('h3').text()).toBe('Mapping')
    const onPage = mount(SectionCard, { props: { title: 'Mapping' }, slots })
    expect(onPage.get('h2').classes()).toContain('text-title-large')
  })

  it('is a plain box without a title', () => {
    const wrapper = mount(SectionCard, { slots })
    expect(wrapper.find('fieldset, h2, h3').exists()).toBe(false)
    expect(wrapper.find('#field').exists()).toBe(true)
  })

  it('names a settings card by its title, without the hint', () => {
    const wrapper = mount(SectionCard, {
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
