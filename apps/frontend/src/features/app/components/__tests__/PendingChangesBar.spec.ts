import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createBootstrap } from 'bootstrap-vue-next'
import PendingChangesBar from '../PendingChangesBar.vue'

const mountBar = (props: { pending: boolean; error?: string }) =>
  mount(PendingChangesBar, { props, global: { plugins: [createBootstrap()] } })

describe('PendingChangesBar', () => {
  it('asks to apply what is saved', () => {
    const alert = mountBar({ pending: true }).find('.alert')
    expect(alert.classes()).toContain('alert-warning')
    expect(alert.text()).toContain('Apply')
  })

  it('turns red with the reason when applying failed, and keeps Apply to retry', async () => {
    const wrapper = mountBar({ pending: true, error: 'Service "unbound" failed to start.' })
    const alert = wrapper.find('.alert')
    expect(alert.classes()).toContain('alert-danger')
    expect(alert.text()).toContain('Service "unbound" failed to start.')
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('apply')).toHaveLength(1)
  })

  it('shows nothing when nothing is pending', () => {
    expect(mountBar({ pending: false }).find('.alert').exists()).toBe(false)
  })
})
