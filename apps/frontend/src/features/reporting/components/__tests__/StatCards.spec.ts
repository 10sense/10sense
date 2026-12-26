import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import StatCards from '../StatCards.vue'

enableAutoUnmount(afterEach)

const stats = [{ label: 'Total', value: '12', note: 'queries' }, { label: 'Blocked' }]
const mountCards = (props: Partial<InstanceType<typeof StatCards>['$props']> = {}) =>
  mount(StatCards, { props: { stats, ...props } })
const values = (wrapper: ReturnType<typeof mountCards>) =>
  wrapper.findAll('dd').map((dd) => dd.text())

describe('StatCards', () => {
  it('has a placeholder for a value that is not there yet while loading, else "–"', async () => {
    const wrapper = mountCards({ loading: true })
    expect(values(wrapper)).toEqual(['12', 'queries', ''])
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(true)
    await wrapper.setProps({ loading: false })
    expect(values(wrapper)).toEqual(['12', 'queries', '–'])
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(false)
  })

  it('says that the firewall refused the numbers, in place of them', () => {
    const wrapper = mountCards({ denied: true })
    expect(wrapper.get('[role=alert]').text()).toContain('lacks the privilege')
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.find('dl').exists()).toBe(false)
  })
})
