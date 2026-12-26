import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import type { BlocklistTest } from '../../stores/tester'
import BlocklistTesterResults from '../BlocklistTesterResults.vue'

enableAutoUnmount(afterEach)

const result = (over: Partial<BlocklistTest>): BlocklistTest => ({
  domain: 'example.com',
  status: 'OK',
  action: 'Pass',
  blocklist: '',
  category: '',
  description: '',
  priority: '',
  sourceNets: [],
  address: '',
  rcode: '',
  ...over,
})

/** As the firewall answers: a blocked domain with its policy, a passed one without. */
const blocked = result({
  domain: 'pixel.facebook.com',
  action: 'Block',
  blocklist: 'EasyPrivacy',
  description: 'testblocklits',
  address: '0.0.0.0',
  rcode: 'NXDOMAIN',
})
const passed = result({ domain: 'example.com' })

const mountResults = (rows: BlocklistTest[]) => mount(BlocklistTesterResults, { props: { rows } })
const items = (wrapper: ReturnType<typeof mountResults>) => wrapper.findAll('.v-list-item')
const facts = (item: ReturnType<ReturnType<typeof mountResults>['get']>) =>
  item.findAll('dl > div').map((fact) => `${fact.get('dt').text()} ${fact.get('dd').text()}`)

describe('BlocklistTesterResults', () => {
  it('lists one entry per domain under the caption', () => {
    const wrapper = mountResults([blocked, passed])
    expect(wrapper.get('.v-list-subheader').text()).toBe('Blocklist test results')
    expect(items(wrapper).map((item) => item.text())).toEqual([
      expect.stringContaining('pixel.facebook.com'),
      expect.stringContaining('example.com'),
    ])
  })

  it('shows the action with its icon, in the colour of what it does', () => {
    const [block, pass] = items(mountResults([blocked, passed]))
    expect(block!.text()).toContain('Block')
    expect(block!.get('.v-avatar').classes()).toContain('bg-error')
    expect(pass!.text()).toContain('Pass')
    expect(pass!.get('.v-avatar').classes()).toContain('bg-success')
    expect(block!.get('.v-avatar .v-icon').attributes('aria-hidden')).toBe('true')
  })

  it('shows what a blocked domain is, its list as a chip, and what a query gets', () => {
    const [block] = items(mountResults([blocked]))
    expect(block!.text()).toContain('testblocklits:')
    expect(block!.findAll('.v-chip').map((chip) => chip.text())).toEqual(['EasyPrivacy'])
    expect(facts(block!)).toEqual([
      expect.stringContaining('Return address: 0.0.0.0'),
      'Rcode: NXDOMAIN',
    ])
  })

  it('shows nothing more for a passed domain', () => {
    const [pass] = items(mountResults([passed]))
    expect(pass!.find('.v-chip').exists()).toBe(false)
    expect(pass!.find('dl').exists()).toBe(false)
  })

  it('leaves out empty details, and shows a status other than OK', () => {
    const [row] = items(
      mountResults([result({ status: 'No answer', sourceNets: ['10.0.0.0/8', '192.168.1.0/24'] })])
    )
    expect(facts(row!)).toEqual(['Status: No answer', expect.stringContaining('Source nets:')])
    expect(row!.findAll('code').map((net) => net.text())).toEqual(['10.0.0.0/8', '192.168.1.0/24'])
  })

  it('shows a placeholder per domain answered last while a test runs', () => {
    const wrapper = mount(BlocklistTesterResults, {
      props: { rows: [blocked, passed], loading: true },
    })
    expect(wrapper.findAll('.v-skeleton-loader')).toHaveLength(2)
    expect(items(wrapper)).toHaveLength(0)
  })

  it('shows one placeholder for the first test', () => {
    const wrapper = mount(BlocklistTesterResults, { props: { rows: [], loading: true } })
    expect(wrapper.findAll('.v-skeleton-loader')).toHaveLength(1)
  })
})
