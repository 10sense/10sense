import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import StateNotice from '../StateNotice.vue'

enableAutoUnmount(afterEach)

const mountNotice = (props: Record<string, unknown>, slots: Record<string, string> = {}) =>
  mount(StateNotice, { props, slots })
const alert = (wrapper: ReturnType<typeof mountNotice>) => wrapper.find('[role=alert]')

describe('StateNotice', () => {
  it('does not announce an empty state as an alert', async () => {
    const wrapper = mountNotice({ state: 'empty', message: 'No backups are available.' })
    await flushPromises()
    expect(wrapper.text()).toBe('No backups are available.')
    expect(alert(wrapper).exists()).toBe(false)
    expect(wrapper.find('[aria-live=assertive]').exists()).toBe(false)
  })

  it.each(['error', 'unreachable'])('announces %s as an alert', async (state) => {
    const wrapper = mountNotice({ state, message: 'It broke.' })
    await flushPromises()
    expect(alert(wrapper).text()).toContain('It broke.')
  })

  it('announces loading politely', () => {
    const wrapper = mountNotice({ state: 'loading' })
    expect(wrapper.find('[role=status]').text()).toBe('Loading…')
    expect(mountNotice({ state: 'loading', message: 'Collecting…' }).text()).toBe('Collecting…')
  })

  it('has its live region in place before loading starts, and empties it afterwards', async () => {
    const wrapper = mountNotice({})
    const region = wrapper.find('[role=status]')
    expect(region.text()).toBe('')
    await wrapper.setProps({ state: 'loading' })
    expect(wrapper.find('[role=status]').element).toBe(region.element)
    expect(region.text()).toBe('Loading…')
    await wrapper.setProps({ state: undefined })
    expect(region.text()).toBe('')
  })

  it('announces an error that follows loading or an empty state', async () => {
    const wrapper = mountNotice({ state: 'loading' })
    await wrapper.setProps({ state: 'empty', message: 'Nothing here.' })
    await flushPromises()
    expect(wrapper.text()).toBe('Nothing here.')
    await wrapper.setProps({ state: 'error', message: 'It broke.' })
    await flushPromises()
    expect(alert(wrapper).text()).toBe('It broke.')
    expect(wrapper.text()).toBe('It broke.')
  })

  it('offers Retry only where the caller handles it', async () => {
    const onRetry = vi.fn()
    expect(mountNotice({ state: 'error', message: 'x' }).find('button').exists()).toBe(false)
    expect(mountNotice({ state: 'empty', message: 'x', onRetry }).find('button').exists()).toBe(
      false
    )
    const button = mountNotice({ state: 'error', message: 'x', onRetry }).find('button')
    expect(button.text()).toBe('Retry')
    await button.trigger('click')
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('keeps Retry busy until the caller’s retry settles, and does not start another', async () => {
    let settle!: () => void
    const onRetry = vi.fn(() => new Promise<void>((resolve) => (settle = resolve)))
    const wrapper = mountNotice({ state: 'error', message: 'x', onRetry })
    const button = wrapper.get('button')
    await button.trigger('click')
    expect(button.classes()).toContain('v-btn--loading')
    await button.trigger('click')
    expect(onRetry).toHaveBeenCalledTimes(1)
    settle()
    await flushPromises()
    expect(button.classes()).not.toContain('v-btn--loading')
  })

  it('shows the caller’s actions under the message', () => {
    const wrapper = mountNotice(
      { state: 'unreachable', message: 'Not accessible.' },
      { actions: '<button>Open Configuration</button>' }
    )
    expect(wrapper.find('.v-alert button').text()).toBe('Open Configuration')
  })

  it.each([
    ['at once', 'loading'],
    ['with content to show', undefined],
  ] as const)('keeps the focus when Retry removes itself %s', async (_, state) => {
    const wrapper = mount(StateNotice, {
      props: {
        state: 'error',
        message: 'x',
        onRetry: () => void wrapper.setProps({ state }),
      },
      attachTo: document.body,
    })
    const button = wrapper.find('button')
    button.element.focus()
    await button.trigger('click')
    await flushPromises()
    expect(wrapper.find('button').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.element)
    // Not a stop of its own on the way through the page.
    expect(wrapper.attributes('tabindex')).toBe('-1')
  })

  it('needs a message for every state but loading (checked by vue-tsc)', () => {
    type Props = InstanceType<typeof StateNotice>['$props']
    const none: Props = {}
    const loading: Props = { state: 'loading' }
    const error: Props = { state: 'error', message: 'It broke.' }
    const changing: Props = { state: 'error' as 'loading' | 'error' | undefined, message: 'x' }
    // @ts-expect-error An error says what is wrong.
    const silentError: Props = { state: 'error' }
    // @ts-expect-error So does an empty state.
    const silentEmpty: Props = { state: 'empty', onRetry: () => {} }
    expect([none, loading, error, changing, silentError, silentEmpty]).toHaveLength(6)
  })
})
