import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import MultiSelectField from '../MultiSelectField.vue'

const options = [
  { value: 'emerg', label: 'Emergency' },
  { value: 'err', label: 'Error' },
  { value: 'info', label: 'Informational' },
]

let wrapper: VueWrapper

function mountField(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
  wrapper = mount(MultiSelectField, {
    props: {
      id: 'levels',
      label: 'Levels',
      options,
      modelValue: ['err'],
      'onUpdate:modelValue': (modelValue: string[]) => wrapper.setProps({ modelValue }),
      ...props,
    },
    attrs,
    attachTo: document.body,
  })
  return wrapper
}

const boxes = () => wrapper.findAll<HTMLInputElement>('input[type=checkbox]')
const updates = () => wrapper.emitted('update:modelValue') ?? []
const checked = () => boxes().map((box) => box.element.checked)
/** The text of the elements `aria-describedby` points to. */
const description = () =>
  (wrapper.find('fieldset').attributes('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent?.trim())

afterEach(() => wrapper.unmount())

describe('MultiSelectField', () => {
  it('is a fieldset named by its legend', () => {
    mountField()
    const fieldset = wrapper.find('fieldset')
    // Only a legend that is the first child names the fieldset.
    expect(fieldset.element.firstElementChild?.tagName).toBe('LEGEND')
    expect(wrapper.find('legend').text()).toBe('Levels')
    expect(fieldset.attributes('id')).toBe('levels')
  })

  it('keeps the help button out of the group name', () => {
    mountField({ help: 'Omit to select all.' })
    expect(wrapper.find('legend').text()).toBe('Levels')
    expect(wrapper.find('legend button').exists()).toBe(false)
    expect(wrapper.find('button[aria-label="Help: Levels"]').exists()).toBe(true)
  })

  it('shows one labelled checkbox per option, in the order given', () => {
    mountField()
    const labels = boxes().map((box) => box.element.labels?.[0]?.textContent?.trim())
    expect(labels).toEqual(['Emergency', 'Error', 'Informational'])
  })

  it('checks the selected values and follows the model', async () => {
    mountField()
    expect(checked()).toEqual([false, true, false])
    await wrapper.setProps({ modelValue: ['emerg', 'info'] })
    expect(checked()).toEqual([true, false, true])
  })

  it('adds and removes values', async () => {
    mountField()
    await boxes()[2]!.setValue(true)
    expect(updates().slice(-1)).toEqual([[['err', 'info']]])
    await boxes()[1]!.setValue(false)
    expect(updates().slice(-1)).toEqual([[['info']]])
  })

  it('keeps a selected value that is not among the options', async () => {
    mountField({ modelValue: ['gone'] })
    await boxes()[0]!.setValue(true)
    expect(updates().slice(-1)).toEqual([[['gone', 'emerg']]])
  })

  it('has no description, nor invalid state, without help and error', () => {
    mountField()
    expect(wrapper.find('fieldset').attributes('aria-describedby')).toBeUndefined()
    expect(wrapper.find('[aria-invalid=true]').exists()).toBe(false)
  })

  it('describes the group with its help', () => {
    mountField({ help: 'Omit to select all.' })
    expect(description()).toEqual(['Omit to select all.'])
  })

  it('describes the group with its help and error, and marks the checkboxes invalid', () => {
    mountField({ help: 'Omit to select all.', error: 'Select a level.' })
    expect(description()).toEqual(['Omit to select all.', 'Select a level.'])
    expect(boxes().map((box) => box.attributes('aria-invalid'))).toEqual(['true', 'true', 'true'])
  })

  it('is invalid itself with an error and no options', async () => {
    mountField({ options: [], modelValue: [] })
    expect(wrapper.find('[aria-invalid]').exists()).toBe(false)
    await wrapper.setProps({ error: 'Select a level.' })
    expect(wrapper.find('fieldset').attributes('aria-invalid')).toBe('true')
    await wrapper.setProps({ options })
    expect(wrapper.find('fieldset').attributes('aria-invalid')).toBeUndefined()
  })

  it('adds a passed aria-describedby to its own help and error', () => {
    const note = document.createElement('p')
    note.id = 'note'
    note.textContent = 'There is no API.'
    document.body.append(note)
    const own = { help: 'Omit to select all.', error: 'Select a level.' }
    mountField(own, { 'aria-describedby': 'note' })
    expect(description()).toEqual(['Omit to select all.', 'Select a level.', 'There is no API.'])
    wrapper.unmount()
    mountField({}, { 'aria-describedby': 'note' })
    expect(description()).toEqual(['There is no API.'])
    note.remove()
  })

  it('disables every checkbox', () => {
    mountField({ disabled: true })
    expect(boxes().every((box) => box.element.matches(':disabled'))).toBe(true)
  })

  it('is enabled by default', () => {
    mountField()
    expect(boxes().some((box) => box.element.matches(':disabled'))).toBe(false)
  })
})

/** Enough options for the field to render closed: Service 1 to Service 16. */
const many = Array.from({ length: 16 }, (_, i) => ({
  value: `s${i + 1}`,
  label: `Service ${i + 1}`,
}))

describe('MultiSelectField, collapsed', () => {
  it('renders closed with few options, behind the button', () => {
    const wrapper = mountField({
      id: 'few',
      label: 'Few',
      options: many.slice(0, 3),
      modelValue: [],
      collapsed: true,
    })
    expect(wrapper.find('#few-toggle').exists()).toBe(true)
    expect(wrapper.find('input[type=checkbox]').exists()).toBe(false)
  })
})

describe('MultiSelectField with many options', () => {
  const mountMany = (props: Record<string, unknown> = {}) =>
    mountField({ id: 'services', label: 'Services', options: many, modelValue: [], ...props })
  const toggle = () => wrapper.get<HTMLButtonElement>('#services-toggle')
  const filter = () => wrapper.get<HTMLInputElement>('input[type=search]')
  const labels = () => boxes().map((box) => box.element.labels?.[0]?.textContent?.trim())
  const box = (label: string) => boxes()[labels().indexOf(label)]!
  const status = () => wrapper.get('[role=status]').text()
  const textOf = (ids = '') =>
    ids
      .split(' ')
      .filter(Boolean)
      .map((id) => document.getElementById(id)?.textContent?.trim())
  /** The button's accessible name: the label and the selection. */
  const name = () => textOf(toggle().attributes('aria-labelledby'))
  const open = () => toggle().trigger('click')

  it('starts above 15 options', () => {
    mountMany({ options: many.slice(0, 15) })
    expect(boxes()).toHaveLength(15)
    expect(wrapper.find('#services-toggle').exists()).toBe(false)
    wrapper.unmount()
    mountMany()
    expect(boxes()).toHaveLength(0)
    expect(toggle().attributes('aria-expanded')).toBe('false')
  })

  it('has one control to tab to while closed', () => {
    mountMany()
    const focusable = wrapper.findAll('button, input, select, textarea, a, [tabindex="0"]')
    expect(focusable.map((el) => el.attributes('id'))).toEqual(['services-toggle'])
    // A button without a type would submit the form.
    expect(toggle().attributes('type')).toBe('button')
  })

  it('opens and closes with the button', async () => {
    mountMany()
    await open()
    expect(toggle().attributes('aria-expanded')).toBe('true')
    const panel = document.getElementById(toggle().attributes('aria-controls')!)!
    expect(panel.querySelectorAll('input[type=checkbox]')).toHaveLength(16)
    await open()
    expect(toggle().attributes('aria-expanded')).toBe('false')
    expect(boxes()).toHaveLength(0)
  })

  it('names the button with the label and the selection', async () => {
    mountMany()
    expect(name()).toEqual(['Services', 'Nothing selected'])
    // In the order of the options.
    await wrapper.setProps({ modelValue: ['s3', 's1'] })
    expect(name()).toEqual(['Services', 'Service 1, Service 3'])
    await wrapper.setProps({ modelValue: ['s1', 's2', 's3'] })
    expect(name()).toEqual(['Services', 'Service 1, Service 2, Service 3'])
    await wrapper.setProps({ modelValue: ['s1', 's2', 's3', 's4'] })
    expect(name()).toEqual(['Services', '4 selected'])
    expect(toggle().text()).toBe('4 selected')
  })

  it('changes the model, and the button with it', async () => {
    mountMany({ modelValue: ['s2'] })
    await open()
    await box('Service 5').setValue(true)
    expect(updates()).toEqual([[['s2', 's5']]])
    expect(toggle().text()).toBe('Service 2, Service 5')
    await box('Service 2').setValue(false)
    expect(updates().slice(-1)).toEqual([[['s5']]])
  })

  it('lists what was selected on opening first, and keeps that order while open', async () => {
    mountMany({ modelValue: ['s9', 's4'] })
    await open()
    const order = labels()
    expect(order.slice(0, 4)).toEqual(['Service 4', 'Service 9', 'Service 1', 'Service 2'])
    await box('Service 4').setValue(false)
    await box('Service 12').setValue(true)
    expect(labels()).toEqual(order)
    await open()
    await open()
    expect(labels().slice(0, 3)).toEqual(['Service 9', 'Service 12', 'Service 1'])
  })

  it('shows a selected value that is not among the options, also once deselected', async () => {
    mountMany({ modelValue: ['gone'] })
    expect(name()).toEqual(['Services', 'gone'])
    await open()
    expect(labels()).toHaveLength(17)
    await box('gone').setValue(false)
    expect(updates().slice(-1)).toEqual([[[]]])
    await box('gone').setValue(true)
    expect(updates().slice(-1)).toEqual([[['gone']]])
  })

  it('filters by label without changing the selection', async () => {
    mountMany({ modelValue: ['s2', 's16'] })
    await open()
    expect(filter().element.labels?.[0]?.textContent).toBe('Filter the options')
    expect(status()).toBe('')
    const live = wrapper.get('[role=status]').element
    await filter().setValue(' SERVICE 1 ')
    expect(labels()).toEqual([16, 1, 10, 11, 12, 13, 14, 15].map((n) => `Service ${n}`))
    expect(status()).toBe('8 options match.')
    // A live region that is replaced is not announced.
    expect(wrapper.get('[role=status]').element).toBe(live)
    await filter().setValue('nothing')
    expect(boxes()).toHaveLength(0)
    expect(status()).toBe('No options match.')
    expect(updates()).toEqual([])
    await filter().setValue('service 12')
    await box('Service 12').setValue(true)
    expect(updates()).toEqual([[['s2', 's16', 's12']]])
    await filter().setValue('')
    expect(status()).toBe('')
    expect(checked().filter(Boolean)).toHaveLength(3)
  })

  it('forgets the filter on closing', async () => {
    mountMany()
    await open()
    await filter().setValue('12')
    await open()
    await open()
    expect(filter().element.value).toBe('')
    expect(boxes()).toHaveLength(16)
  })

  it('does not submit the form with Enter in the filter', async () => {
    mountMany()
    await open()
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    filter().element.dispatchEvent(enter)
    expect(enter.defaultPrevented).toBe(true)
  })

  it('closes on Escape, back to the button, and leaves the drawer open', async () => {
    const onDrawer = vi.fn()
    document.body.addEventListener('keydown', onDrawer)
    mountMany()
    for (const focusIn of [filter, () => box('Service 3'), toggle]) {
      await open()
      focusIn().element.focus()
      await focusIn().trigger('keydown', { key: 'Escape' })
      expect(toggle().attributes('aria-expanded')).toBe('false')
      expect(document.activeElement).toBe(toggle().element)
    }
    expect(onDrawer).not.toHaveBeenCalled()
    // Closed, Escape belongs to the drawer.
    await toggle().trigger('keydown', { key: 'Escape' })
    expect(onDrawer).toHaveBeenCalledOnce()
    document.body.removeEventListener('keydown', onDrawer)
  })

  it('is a described group, and so is its button', () => {
    mountMany({ help: 'Omit to select all.', error: 'Select a service.' })
    expect(wrapper.get('fieldset').element.firstElementChild?.tagName).toBe('LEGEND')
    expect(wrapper.get('legend').text()).toBe('Services')
    expect(description()).toEqual(['Omit to select all.', 'Select a service.'])
    expect(textOf(toggle().attributes('aria-describedby'))).toEqual(description())
  })

  it('is invalid with an error, closed and open', async () => {
    mountMany()
    expect(toggle().attributes('aria-invalid')).toBeUndefined()
    await wrapper.setProps({ error: 'Select a service.' })
    expect(toggle().attributes('aria-invalid')).toBe('true')
    await open()
    expect(boxes().every((b) => b.attributes('aria-invalid') === 'true')).toBe(true)
  })

  it('cannot be opened while disabled, but names all that is selected', async () => {
    mountMany({ modelValue: ['s1', 's2', 's3', 's4'] })
    await open()
    await wrapper.setProps({ disabled: true })
    expect(toggle().element.matches(':disabled')).toBe(true)
    expect(toggle().attributes('aria-expanded')).toBe('false')
    expect(boxes()).toHaveLength(0)
    expect(toggle().text()).toBe('Service 1, Service 2, Service 3, Service 4')
  })
})
