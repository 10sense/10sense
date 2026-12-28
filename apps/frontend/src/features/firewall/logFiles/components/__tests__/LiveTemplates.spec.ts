import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import { bus } from '@/lib/bus'
import { postJson, postSearch } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import { rendered } from '@/tests/messages'
import type { LiveFilter } from '../../liveFilter'
import LiveTemplates from '../LiveTemplates.vue'

vi.mock('@/lib/api', () => ({ postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const blocked: LiveFilter[] = [{ field: 'action', operator: '=', value: 'block' }]

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(postJson).mockReset()
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({
      rows: [{ uuid: 't1', name: 'Blocked', filters: 'action=block', or: '1' }],
    })
})

async function mountTemplates(filters: LiveFilter[] = [], any = false) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { template: '<div />' } }],
  })
  const wrapper = mount(LiveTemplates, {
    props: { filters, any },
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return wrapper
}
type Wrapper = Awaited<ReturnType<typeof mountTemplates>>

const button = (wrapper: Wrapper, label: string) => wrapper.get(`[aria-label="${label}"]`)
const choose = async (wrapper: Wrapper, id: string) => {
  wrapper.findComponent(OptionSelect).vm.$emit('update:modelValue', id)
  await flushPromises()
}

describe('LiveTemplates', () => {
  it('applies a chosen template, and None clears the filters', async () => {
    const wrapper = await mountTemplates()
    await choose(wrapper, 't1')
    expect(wrapper.emitted('apply')).toEqual([[blocked, true]])
    await choose(wrapper, '')
    expect(wrapper.emitted('apply')?.at(-1)).toEqual([[], false])
  })

  it('updates the chosen template once the filters differ from it, and removes it', async () => {
    const wrapper = await mountTemplates()
    await choose(wrapper, 't1')
    await wrapper.setProps({ filters: blocked, any: true })
    const update = 'Update the chosen template with these filters'
    expect(button(wrapper, update).attributes('disabled')).toBeDefined()
    // Saved as it is, it would only be a copy.
    expect(button(wrapper, 'Save as template').attributes('disabled')).toBeDefined()

    await wrapper.setProps({ any: false })
    vi.mocked(postJson).mockResolvedValue({ result: 'saved' })
    await button(wrapper, update).trigger('click')
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/diagnostics/lvtemplate/set_item/{uuid}',
      { template: { name: 'Blocked', filters: 'action=block', or: '0' } },
      { uuid: 't1' }
    )

    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    await button(wrapper, 'Remove the chosen template').trigger('click')
    await flushPromises()
    const confirm = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
    confirm.find((b) => b.textContent?.trim() === 'Remove')!.click()
    await flushPromises()
    expect(postJson).toHaveBeenLastCalledWith(
      '/diagnostics/lvtemplate/del_item/{uuid}',
      {},
      { uuid: 't1' }
    )
  })

  it('does not update a template to no filters, which the firewall refuses', async () => {
    const wrapper = await mountTemplates()
    await choose(wrapper, 't1')
    await wrapper.setProps({ filters: [], any: true })
    expect(
      button(wrapper, 'Update the chosen template with these filters').attributes('disabled')
    ).toBeDefined()
  })

  it('says why on hover, around the button that is off for a comma', async () => {
    const wrapper = await mountTemplates([{ field: 'src', operator: '~', value: '1,2' }])
    const off = wrapper.findAll('[aria-label="A template cannot keep a value with a comma"]')
    expect(off).toHaveLength(2)
    for (const btn of off) {
      expect(btn.attributes('disabled')).toBeDefined()
      // The tooltip's activator, which a disabled button would not be.
      expect(btn.element.parentElement?.tagName).toBe('SPAN')
      expect(btn.element.parentElement?.getAttribute('aria-describedby')).toBeTruthy()
    }
  })

  it('keeps in the template the filters it could not read, on update', async () => {
    vi.mocked(postSearch).mockResolvedValue({
      rows: [{ uuid: 't1', name: 'Old', filters: 'action=block,src or dst~10', or: '0' }],
    })
    const wrapper = await mountTemplates()
    const notified = vi.fn()
    bus.on('notify', notified)
    await choose(wrapper, 't1')
    bus.off('notify', notified)
    expect(rendered(notified.mock.calls[0]?.[0].message)).toBe(
      '1 filter of this template is not one this view can show, and was left out.'
    )
    await wrapper.setProps({
      filters: [...blocked, { field: 'dstport', operator: '=', value: '443' }],
    })
    vi.mocked(postJson).mockResolvedValue({ result: 'saved' })
    await button(wrapper, 'Update the chosen template with these filters').trigger('click')
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/diagnostics/lvtemplate/set_item/{uuid}',
      { template: { name: 'Old', filters: 'action=block,dstport=443,src or dst~10', or: '0' } },
      { uuid: 't1' }
    )
  })

  it('saves the filters as a new template under a name, and chooses it', async () => {
    const wrapper = await mountTemplates(blocked)
    await button(wrapper, 'Save as template').trigger('click')
    await flushPromises()
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!
    const input = dialog.querySelector('input')!
    input.value = 'Mine'
    input.dispatchEvent(new Event('input'))
    vi.mocked(postJson).mockResolvedValue({ result: 'saved', uuid: 't1' })
    dialog.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith('/diagnostics/lvtemplate/add_item', {
      template: { name: 'Mine', filters: 'action=block', or: '0' },
    })
    expect(wrapper.findComponent(OptionSelect).props('modelValue')).toBe('t1')
  })

  it('cannot save without filters, nor a value with a comma', async () => {
    const wrapper = await mountTemplates()
    expect(button(wrapper, 'Save as template').attributes('disabled')).toBeDefined()
    await wrapper.setProps({ filters: [{ field: 'src', operator: '~', value: '1,2' }] })
    expect(
      button(wrapper, 'A template cannot keep a value with a comma').attributes('disabled')
    ).toBeDefined()
  })

  it('says why in place of the controls when the templates did not load', async () => {
    vi.mocked(postSearch).mockRejectedValue(httpError(500))
    const wrapper = await mountTemplates()
    expect(shownErrors(wrapper)).toEqual([
      expect.stringContaining('Could not load the filter templates.'),
    ])
    expect(wrapper.get('[role="group"]').isVisible()).toBe(false)
  })
})
