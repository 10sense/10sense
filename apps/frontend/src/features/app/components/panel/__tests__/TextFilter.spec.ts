import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createBootstrap } from 'bootstrap-vue-next'
import TextFilter from '../TextFilter.vue'

enableAutoUnmount(afterEach)

function mountFilter(props: { modelValue?: string; count?: number } = {}) {
  const wrapper = mount(TextFilter, {
    props: {
      title: 'Search',
      label: 'Search the packages',
      modelValue: '',
      'onUpdate:modelValue': (modelValue: string) => void wrapper.setProps({ modelValue }),
      ...props,
    },
    attachTo: document.body,
    global: { plugins: [createBootstrap()] },
  })
  return wrapper
}

const input = (wrapper: ReturnType<typeof mountFilter>) => wrapper.find('input')
const status = (wrapper: ReturnType<typeof mountFilter>) => wrapper.find('[role=status]')

describe('TextFilter', () => {
  it('is a labelled search field in a titled filter group', () => {
    const wrapper = mountFilter()
    expect(wrapper.find('h2').text()).toBe('Search')
    expect(input(wrapper).attributes('type')).toBe('search')
    expect(input(wrapper).element.labels?.[0]?.textContent?.trim()).toBe('Search the packages')
  })

  it('edits the model', async () => {
    const wrapper = mountFilter()
    await input(wrapper).setValue('curl')
    expect(wrapper.props('modelValue')).toBe('curl')
  })

  it('offers Clear while it holds a text; Clear leaves the focus in the field', async () => {
    const wrapper = mountFilter()
    expect(wrapper.find('button').exists()).toBe(false)
    await wrapper.setProps({ modelValue: 'curl' })
    const clear = wrapper.find('button')
    expect(clear.attributes('aria-label')).toBe('Clear')
    clear.element.focus()
    await clear.trigger('click')
    expect(input(wrapper).element.value).toBe('')
    expect(wrapper.find('button').exists()).toBe(false)
    expect(document.activeElement).toBe(input(wrapper).element)
  })

  it('announces how many rows match, in a region that is already there', async () => {
    const wrapper = mountFilter({ count: 94 })
    const { element } = status(wrapper)
    expect(status(wrapper).text()).toBe('')
    for (const [count, text] of [
      [12, '12 rows match.'],
      [1, '1 row matches.'],
      [0, 'No rows match.'],
    ] as const) {
      await wrapper.setProps({ modelValue: 'c', count })
      expect(status(wrapper).text()).toBe(text)
    }
    await wrapper.setProps({ modelValue: '', count: 94 })
    expect(status(wrapper).text()).toBe('')
    expect(status(wrapper).element).toBe(element)
  })
})
