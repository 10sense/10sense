import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import DuidField from '../DuidField.vue'

const base = {
  field: { key: 'dhcp6_duid', kind: 'custom' as const },
  id: 'interface-settings-dhcp6_duid',
  value: '00:01',
  label: 'System DHCP Unique Identifier',
  required: false,
  valid: false,
  values: {},
}

describe('DuidField', () => {
  it('inserts an offered DUID and clears the field', async () => {
    const update = vi.fn()
    const wrapper = mount(DuidField, {
      props: { ...base, update, duids: { current: '00:01:aa', ll: '00:03:bb' } },
      attachTo: document.body,
    })
    await wrapper.get('button[aria-haspopup="menu"]').trigger('click')
    // The menu is teleported out of the component.
    await vi.waitFor(() => expect(document.querySelector('[role=menuitem]')).not.toBeNull())
    const items = [...document.querySelectorAll<HTMLElement>('[role=menuitem]')]
    // The two offered DUIDs and Clear; types the firewall did not offer have no entry.
    expect(items).toHaveLength(3)
    items[1]!.click()
    expect(update).toHaveBeenLastCalledWith('00:03:bb')
    items[2]!.click()
    expect(update).toHaveBeenLastCalledWith('')
    wrapper.unmount()
  })
})
