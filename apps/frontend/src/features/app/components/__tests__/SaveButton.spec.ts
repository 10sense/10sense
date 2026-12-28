import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { INVALID_HINT } from '@/tests/saveButton'
import SaveButton from '../SaveButton.vue'
import type { SaveState } from '../saveState'

enableAutoUnmount(afterEach)

interface Props {
  state?: SaveState
  hint?: string
  label?: string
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
    props: { state: 'ready' as const, ...props },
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

  it.each<[SaveState, boolean]>([
    ['clean', false],
    ['saving', true],
    ['blocked', false],
  ])('looks disabled while %s and does not submit, but can keep the focus', (state, spinning) => {
    const { wrapper, el, submitsOnClick, spins } = mountSave({ state })
    expect(wrapper.text()).toBe('Save')
    expect(el.getAttribute('aria-disabled')).toBe('true')
    expect(wrapper.classes()).toContain('v-btn--disabled')
    expect(wrapper.classes()).not.toContain('bg-warning')
    // A native `disabled` would lose the focus.
    expect(el.disabled).toBe(false)
    // Only a save that runs shows that it works.
    expect(spins()).toBe(spinning)
    expect(submitsOnClick()).toBe(0)
  })

  it('says that it verifies, in the warning colour, and does not submit', async () => {
    const { wrapper, el, submitsOnClick, spins } = mountSave({ state: 'verifying', label: 'Apply' })
    expect(wrapper.text()).toBe('Verifying…')
    expect(wrapper.classes()).toContain('bg-warning')
    expect(wrapper.classes()).not.toContain('v-btn--disabled')
    expect(spins()).toBe(true)
    expect(el.getAttribute('aria-disabled')).toBe('true')
    expect(el.disabled).toBe(false)
    expect(submitsOnClick()).toBe(0)

    await wrapper.setProps({ state: 'ready' })
    expect(wrapper.text()).toBe('Apply')
    expect(wrapper.classes()).toContain('bg-primary')
    expect(spins()).toBe(false)
    expect(submitsOnClick()).toBe(1)
  })

  it('says why it is blocked, only while it is, and keeps the focus', async () => {
    const { wrapper, el } = mountSave({ hint: 'Fix the fields.' })
    const description = () =>
      document.getElementById(el.getAttribute('aria-describedby') ?? '')?.textContent
    expect(description()).toBeUndefined()
    el.focus()
    await wrapper.setProps({ state: 'blocked' })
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

    await wrapper.setProps({ state: 'saving' })
    await flushPromises()
    expect(description()).toBeUndefined()
    await wrapper.setProps({ state: 'ready' })
    await flushPromises()
    expect(description()).toBeUndefined()
  })

  it('says itself what to do while a check fails, and lets the form show where', async () => {
    const { wrapper, el, submitsOnClick } = mountSave({ state: 'invalid', hint: 'Not this one.' })
    await flushPromises()
    expect(wrapper.classes()).toContain('v-btn--disabled')
    expect(el.getAttribute('aria-disabled')).toBe('true')
    expect(submitsOnClick()).toBe(1)
    expect(document.getElementById(el.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      INVALID_HINT
    )
  })
})
