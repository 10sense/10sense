import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import InterfaceBadge from '../InterfaceBadge.vue'
import { assignInterfaceColors, provideInterfaceColors } from '../interfaceColors'
import { dataColor } from '@/features/app/dataColors'

describe('the interface colours', () => {
  it('go by the place in the whole list', () => {
    expect([...assignInterfaceColors(['LAN', 'WAN'])]).toEqual([
      ['LAN', 1],
      ['WAN', 2],
    ])
  })

  it('start over after the last colour', () => {
    expect(dataColor(14).color).toBe('rgb(var(--v-theme-data-14))')
    expect(dataColor(15).color).toBe('rgb(var(--v-theme-data-1))')
  })

  it('reach the badges below, which follow the list', async () => {
    const names = ref(['LAN', 'WAN'])
    const wrapper = mount(
      defineComponent(() => {
        provideInterfaceColors(names)
        return () => h(InterfaceBadge, { name: 'WAN' })
      })
    )
    expect(wrapper.get('.interface-badge').attributes('style')).toContain('--v-theme-data-2')
    names.value = ['WAN']
    await nextTick()
    expect(wrapper.get('.interface-badge').attributes('style')).toContain('--v-theme-data-1')
  })

  it('leave a badge grey when there are none', () => {
    const badge = mount(InterfaceBadge, { props: { name: 'LAN' } }).get('.interface-badge')
    expect(badge.classes()).toContain('bg-surface-variant')
  })
})
