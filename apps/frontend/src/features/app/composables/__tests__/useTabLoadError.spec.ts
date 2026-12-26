import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { text, type Message } from '@shared/i18n/message'
import { provideLoadError, useTabLoadError } from '../useTabLoadError'

const failed = [text('Could not load the things.')]

/** A provider that says the error itself unless claimed, around `count` components that would. */
function mountScope(count: number, shows = ref(true)) {
  const error = ref<Message[] | null>(failed)
  const Table = defineComponent({
    setup() {
      const load = useTabLoadError(() => shows.value)
      return () => h('li', load.error.value ? 'error' : 'nothing')
    },
  })
  const wrapper = mount(
    defineComponent({
      setup() {
        const { isClaimed } = provideLoadError(
          () => error.value,
          () => undefined
        )
        return () => [
          h('p', isClaimed.value ? 'claimed' : 'own notice'),
          h(
            'ul',
            Array.from({ length: count }, (_, key) => h(Table, { key }))
          ),
        ]
      },
    })
  )
  const said = () => wrapper.findAll('li').map((li) => li.text())
  return { wrapper, error, shows, said }
}

describe('useTabLoadError', () => {
  it('leaves the error to the provider while nothing inside says it', async () => {
    const { wrapper, shows, said } = mountScope(1, ref(false))
    await nextTick()
    expect(wrapper.get('p').text()).toBe('own notice')
    expect(said()).toEqual(['nothing'])
    shows.value = true
    await nextTick()
    expect(wrapper.get('p').text()).toBe('claimed')
    expect(said()).toEqual(['error'])
  })

  it('says the error once, in the first of several that would', async () => {
    const { wrapper, said } = mountScope(3)
    await nextTick()
    expect(wrapper.get('p').text()).toBe('claimed')
    expect(said()).toEqual(['error', 'nothing', 'nothing'])
  })

  it('gives the error back once it is gone', async () => {
    const { wrapper, error, said } = mountScope(2)
    await nextTick()
    error.value = null
    await nextTick()
    expect(wrapper.get('p').text()).toBe('own notice')
    expect(said()).toEqual(['nothing', 'nothing'])
  })

  it('has no error without a provider', () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          const load = useTabLoadError(() => true)
          return () => h('p', String(load.error.value))
        },
      })
    )
    expect(wrapper.text()).toBe('null')
  })
})
