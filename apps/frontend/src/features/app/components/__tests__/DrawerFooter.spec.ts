import { afterEach, describe, expect, it, onTestFinished } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import DrawerFooter from '../DrawerFooter.vue'

enableAutoUnmount(afterEach)

const mountFooter = (props: { formId?: string; saving?: boolean; clean?: boolean } = {}) =>
  mount(DrawerFooter, {
    props,
    attachTo: document.body,
  })
const labels = (wrapper: ReturnType<typeof mountFooter>) =>
  wrapper.findAll('button').map((b) => b.text())

/** Adds the form that Save submits. */
function countSubmits() {
  const form = document.createElement('form')
  form.id = 'job-form'
  document.body.append(form)
  let submits = 0
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    submits++
  })
  onTestFinished(() => form.remove())
  return () => submits
}

describe('DrawerFooter', () => {
  it('offers only Close when there is no form to save', async () => {
    const wrapper = mountFooter()
    expect(labels(wrapper)).toEqual(['Close'])
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('offers Cancel and Save for a form', async () => {
    const wrapper = mountFooter({ formId: 'job-form' })
    expect(labels(wrapper)).toEqual(['Cancel', 'Save'])
    await wrapper.findAll('button')[0]!.trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('disables Cancel while saving: the drawer waits for the save', () => {
    const wrapper = mountFooter({ formId: 'job-form', saving: true })
    expect(wrapper.findAll('button')[0]!.attributes('disabled')).toBeDefined()
  })

  it('Save submits the form', async () => {
    const submits = countSubmits()
    const wrapper = mountFooter({ formId: 'job-form' })
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(submits()).toBe(1)
    expect(wrapper.emitted('close')).toBeUndefined()
  })

  it('blocks Save, but not Cancel, while saving', async () => {
    const submits = countSubmits()
    const wrapper = mountFooter({ formId: 'job-form', saving: true })
    expect(labels(wrapper)).toEqual(['Cancel', 'Saving…'])
    const [cancel, save] = wrapper.findAll('button')
    expect(cancel!.attributes('aria-disabled')).toBeUndefined()
    expect(save!.attributes('aria-disabled')).toBe('true')
    // A native `disabled` would take the focus away from the button just pressed.
    expect(save!.attributes('disabled')).toBeUndefined()
    await save!.trigger('click')
    expect(submits()).toBe(0)
    await wrapper.setProps({ saving: false })
    await save!.trigger('click')
    expect(submits()).toBe(1)
  })

  it('blocks Save, but not Cancel, while the form has no edits', async () => {
    const submits = countSubmits()
    const wrapper = mountFooter({ formId: 'job-form', clean: true })
    expect(labels(wrapper)).toEqual(['Cancel', 'Save'])
    const [cancel, save] = wrapper.findAll('button')
    expect(save!.attributes('aria-disabled')).toBe('true')
    expect(save!.attributes('disabled')).toBeUndefined()
    await save!.trigger('click')
    expect(submits()).toBe(0)
    await cancel!.trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)

    await wrapper.setProps({ clean: false })
    expect(save!.attributes('aria-disabled')).toBeUndefined()
    await save!.trigger('click')
    expect(submits()).toBe(1)
  })
})
