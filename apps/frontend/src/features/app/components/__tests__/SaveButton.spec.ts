import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import SaveButton from '../SaveButton.vue'

enableAutoUnmount(afterEach)

interface Props {
  busy?: boolean
  disabled?: boolean
  hint?: string
  label?: string
  clean?: boolean
  verifying?: boolean
}

/** Mounts Save next to the form it submits. */
function mountSave(props: Props = {}) {
  const form = document.createElement('form')
  form.id = 'job-form'
  document.body.append(form)
  let submits = 0
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    submits++
  })
  onTestFinished(() => form.remove())
  const wrapper = mount(SaveButton, {
    props: { busy: false, ...props },
    attrs: { form: 'job-form' },
    attachTo: document.body,
  })
  const el = wrapper.element as HTMLButtonElement
  return {
    wrapper,
    el,
    /** How often a click has submitted the form. */
    submitsOnClick() {
      const before = submits
      el.click()
      return submits - before
    },
    spins: () => el.querySelector('.v-spinner, [role=progressbar]') !== null,
  }
}

describe('SaveButton', () => {
  it('submits its form, in the primary colour', () => {
    const { wrapper, el, submitsOnClick, spins } = mountSave()
    expect(wrapper.text()).toBe('Save')
    expect(el.disabled).toBe(false)
    expect(el.hasAttribute('aria-disabled')).toBe(false)
    expect(wrapper.classes()).toContain('bg-primary')
    expect(wrapper.classes()).not.toContain('v-btn--disabled')
    expect(spins()).toBe(false)
    expect(submitsOnClick()).toBe(1)
  })

  it.each([
    ['clean', { clean: true }, false],
    ['busy', { busy: true }, true],
    ['disabled', { disabled: true }, false],
  ])(
    'looks disabled while %s and does not submit, but can keep the focus',
    (_, props, spinning) => {
      const { wrapper, el, submitsOnClick, spins } = mountSave(props)
      expect(wrapper.text()).toBe('Save')
      expect(el.getAttribute('aria-disabled')).toBe('true')
      expect(wrapper.classes()).toContain('v-btn--disabled')
      // A native `disabled` would lose the focus.
      expect(el.disabled).toBe(false)
      // Only a save that runs shows that it works.
      expect(spins()).toBe(spinning)
      expect(submitsOnClick()).toBe(0)
    }
  )

  it('says that it verifies, in the warning colour, and does not submit', async () => {
    const { wrapper, el, submitsOnClick, spins } = mountSave({ verifying: true, label: 'Apply' })
    expect(wrapper.text()).toBe('Verifying…')
    expect(wrapper.classes()).toContain('bg-warning')
    expect(wrapper.classes()).not.toContain('v-btn--disabled')
    expect(spins()).toBe(true)
    expect(el.getAttribute('aria-disabled')).toBe('true')
    expect(el.disabled).toBe(false)
    expect(submitsOnClick()).toBe(0)

    await wrapper.setProps({ verifying: false })
    expect(wrapper.text()).toBe('Apply')
    expect(wrapper.classes()).toContain('bg-primary')
    expect(spins()).toBe(false)
    expect(submitsOnClick()).toBe(1)
  })

  it.each([
    ['saves', { busy: true }, true],
    ['has no edits', { clean: true }, false],
    ['cannot be saved', { disabled: true }, false],
  ])('does not say that it verifies while the form %s', (_, props, spinning) => {
    const { wrapper, submitsOnClick, spins } = mountSave({ verifying: true, ...props })
    expect(wrapper.text()).toBe('Save')
    expect(wrapper.classes()).not.toContain('bg-warning')
    expect(spins()).toBe(spinning)
    expect(submitsOnClick()).toBe(0)
  })

  it('says why it is disabled, only while it is, and keeps the focus', async () => {
    const { wrapper, el } = mountSave({ hint: 'Fix the fields.' })
    const description = () =>
      document.getElementById(el.getAttribute('aria-describedby') ?? '')?.textContent
    expect(description()).toBeUndefined()
    el.focus()
    await wrapper.setProps({ disabled: true })
    // The tooltip finds its button after the render.
    await flushPromises()
    expect(description()).toBe('Fix the fields.')
    expect(wrapper.element).toBe(el)
    expect(document.activeElement).toBe(el)
    // For the eye, in a tooltip.
    el.dispatchEvent(new MouseEvent('mouseenter'))
    await vi.waitFor(() =>
      expect(document.querySelector('.v-tooltip .v-overlay__content')?.textContent).toBe(
        'Fix the fields.'
      )
    )

    await wrapper.setProps({ busy: true })
    await flushPromises()
    expect(description()).toBeUndefined()
    await wrapper.setProps({ busy: false, disabled: false })
    await flushPromises()
    expect(description()).toBeUndefined()
  })
})
