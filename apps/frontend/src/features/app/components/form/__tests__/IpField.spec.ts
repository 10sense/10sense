import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { formChecksKey, type FormChecksContext } from '@/features/app/composables/useFormChecks'
import IpField from '../IpField.vue'

function mountField(props: Record<string, unknown> = {}, options: { attachTo?: Element } = {}) {
  const wrapper = mount(IpField, {
    props: {
      id: 'ip',
      label: 'Address',
      modelValue: '',
      subnets: true,
      'onUpdate:modelValue': (v: string) => wrapper.setProps({ modelValue: v }),
      ...props,
    },
    ...options,
  })
  return wrapper
}

describe('IpField', () => {
  it('tokenizes valid text and keeps invalid text with a message', async () => {
    const wrapper = mountField({ multiple: true })
    const input = wrapper.get('input')

    await input.setValue('0.0.0.')
    expect(wrapper.text()).toContain('Invalid IP address')
    expect(wrapper.emitted('update:invalid')?.slice(-1)).toEqual([[true]])
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    await input.setValue('6.6.6.6')
    await input.trigger('keydown', { key: 'Enter' })
    await input.setValue('7.7.7.7/24,')
    await flushPromises()
    expect(wrapper.props('modelValue')).toBe('6.6.6.6/32,7.7.7.7/24')
    expect(wrapper.emitted('update:invalid')?.slice(-1)).toEqual([[false]])
    expect(input.element.value).toBe('')

    await input.trigger('keydown', { key: 'Backspace' })
    expect(wrapper.props('modelValue')).toBe('6.6.6.6/32')
  })

  it('replaces the token when not multiple, committing on blur', async () => {
    const wrapper = mountField({ modelValue: '10.0.0.0/8' })
    await wrapper.get('input').setValue('10.1.0.0/16')
    await wrapper.get('input').trigger('blur')
    expect(wrapper.props('modelValue')).toBe('10.1.0.0/16')
  })

  it('suggests the "any" networks that are not entered yet', async () => {
    const wrapper = mountField({ multiple: true, modelValue: '0.0.0.0/0' })
    expect(wrapper.text()).toContain('Any IPv4')
    await wrapper.get('input').trigger('focus')
    const options = wrapper.findAll('[role="option"]')
    expect(options.map((o) => o.text())).toEqual(['Any IPv6'])
    await options[0]!.trigger('mousedown')
    expect(wrapper.props('modelValue')).toBe('0.0.0.0/0,::/0')
  })

  describe('the suggestions, by keyboard', () => {
    /** Focused, with both networks suggested, inside a page that listens as a drawer does. */
    async function openField(props: Record<string, unknown> = {}) {
      const wrapper = mountField({ multiple: true, ...props }, { attachTo: document.body })
      const input = wrapper.get('input')
      await input.trigger('focus')
      const onDocument = vi.fn()
      document.addEventListener('keydown', onDocument)
      onTestFinished(() => {
        document.removeEventListener('keydown', onDocument)
        wrapper.unmount()
      })
      const press = async (key: string) => {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
        input.element.dispatchEvent(event)
        await flushPromises()
        return event
      }
      /** The suggestion the input points to and the one shown as selected: the same. */
      const active = () => {
        const id = input.attributes('aria-activedescendant')
        const selected = wrapper.findAll('[role="option"][aria-selected="true"]')
        expect(selected.map((option) => option.attributes('id'))).toEqual(id ? [id] : [])
        return selected[0]?.text()
      }
      const isOpen = () => input.attributes('aria-expanded') === 'true'
      return { wrapper, press, active, isOpen, onDocument }
    }

    it('goes through them with the arrow keys, around both ends', async () => {
      const { press, active } = await openField()
      expect(active()).toBeUndefined()
      await press('ArrowDown')
      expect(active()).toBe('Any IPv4')
      await press('ArrowDown')
      expect(active()).toBe('Any IPv6')
      await press('ArrowDown')
      expect(active()).toBe('Any IPv4')
      await press('ArrowUp')
      expect(active()).toBe('Any IPv6')
      await press('ArrowUp')
      expect(active()).toBe('Any IPv4')
    })

    it('starts at the last one with ArrowUp', async () => {
      const { press, active } = await openField()
      await press('ArrowUp')
      expect(active()).toBe('Any IPv6')
    })

    it('adds the chosen one on Enter, without submitting the form', async () => {
      const { wrapper, press, isOpen } = await openField({ modelValue: '10.0.0.0/8' })
      await press('ArrowDown')
      const enter = await press('Enter')
      expect(enter.defaultPrevented).toBe(true)
      expect(wrapper.props('modelValue')).toBe('10.0.0.0/8,0.0.0.0/0')
      expect(isOpen()).toBe(false)
    })

    it('leaves Enter to the form when none is chosen and nothing is typed', async () => {
      const { wrapper, press } = await openField()
      const enter = await press('Enter')
      expect(enter.defaultPrevented).toBe(false)
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })

    it('closes them on Escape, and only the next Escape reaches the drawer', async () => {
      const { press, isOpen, onDocument } = await openField()
      expect(isOpen()).toBe(true)
      await press('Escape')
      expect(isOpen()).toBe(false)
      expect(onDocument).not.toHaveBeenCalled()
      await press('Escape')
      expect(onDocument).toHaveBeenCalledOnce()
    })

    it('opens them again with an arrow key, which chooses none yet', async () => {
      const { press, active, isOpen } = await openField()
      await press('Escape')
      await press('ArrowDown')
      expect(isOpen()).toBe(true)
      expect(active()).toBeUndefined()
      await press('ArrowDown')
      expect(active()).toBe('Any IPv4')
    })
  })

  it('describes the input by its help, error, tokens and the message on typed text', async () => {
    const wrapper = mountField({}, { attachTo: document.body })
    onTestFinished(() => wrapper.unmount())
    const input = wrapper.get('input')
    const describedBy = () => input.attributes('aria-describedby')?.split(' ')
    expect(describedBy()).toEqual(['ip-tokens'])

    await wrapper.setProps({ help: 'Some help', error: 'Some error' })
    await input.setValue('nonsense')
    expect(describedBy()).toEqual(['ip-help', 'ip-error', 'ip-tokens', 'ip-draft-error'])
    for (const id of describedBy()!) expect(document.getElementById(id)).not.toBeNull()
  })

  it('holds its form while it has text that is no address, by its id as that changes', async () => {
    const held = new Set<string>()
    const hold = vi.fn(
      (id: string, isHeld: boolean) => void (isHeld ? held.add(id) : held.delete(id))
    )
    const wrapper = mount(IpField, {
      props: { id: 'ip-1', label: 'Address', modelValue: '' },
      global: { provide: { [formChecksKey as symbol]: { hold } as Partial<FormChecksContext> } },
    })
    await wrapper.get('input').setValue('nonsense')
    expect([...held]).toEqual(['ip-1'])
    // Reused at another place, e.g. a port's field after an earlier port goes.
    await wrapper.setProps({ id: 'ip-0' })
    expect([...held]).toEqual(['ip-0'])
    await wrapper.get('input').setValue('')
    expect(held.size).toBe(0)
    await wrapper.get('input').setValue('nonsense')
    wrapper.unmount()
    expect(held.size).toBe(0)
  })
})
