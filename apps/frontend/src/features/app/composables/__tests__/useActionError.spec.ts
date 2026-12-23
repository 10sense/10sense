import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { text, type Message } from '@shared/i18n/message'
import { actionSlice } from '@/store/slices'
import { rendered } from '@/tests/messages'
import { recordToasts } from '@/tests/toasts'
import { useActionError, type FailingAction } from '../useActionError'

enableAutoUnmount(afterEach)

let router: Router
beforeEach(async () => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/list/edit/a')
})

/** An action whose calls end when the test says so. */
function makeAction(failed = 'Not removed.') {
  let settle!: (reasons: Message[] | void) => void
  const action = actionSlice<[]>({
    failed: text(failed),
    run: () => new Promise((resolve) => (settle = resolve)),
  })
  async function finish(reasons: Message[] | void) {
    settle(reasons)
    await flushPromises()
  }
  return { action, succeed: () => finish(), fail: () => finish([]) }
}

const Shows = defineComponent({
  props: { action: { type: Object, required: true } },
  setup(props, { expose }) {
    const { error, dismiss } = useActionError(() => props.action as FailingAction)
    expose({ dismiss })
    return () => h('p', error.value ? rendered(error.value) : '')
  },
})
const show = (action: FailingAction) =>
  mount(Shows, { props: { action }, global: { plugins: [router] } })
const dismiss = (wrapper: ReturnType<typeof show>) =>
  (wrapper.vm as unknown as { dismiss: () => void }).dismiss()

describe('useActionError', () => {
  it('shows a failure, with no toast, until the next call', async () => {
    const { errors } = recordToasts()
    const { action, fail } = makeAction()
    const wrapper = show(action)
    void action.run()
    await fail()
    expect(wrapper.text()).toBe('Not removed.')
    expect(errors()).toEqual([])
    void action.run()
    await flushPromises()
    expect(wrapper.text()).toBe('')
  })

  it('leaves a failure that no component shows to a toast', async () => {
    const { errors } = recordToasts()
    const { action, fail } = makeAction()
    show(makeAction().action)
    void action.run()
    await fail()
    expect(errors()).toEqual(['Not removed.'])
  })

  it.each<[string, (wrapper: ReturnType<typeof show>, action: FailingAction) => unknown]>([
    ['another record is shown', () => router.push('/list/edit/b')],
    [
      'the user has come back to the record',
      async () => {
        await router.push('/list/edit/b')
        await flushPromises()
        await router.push('/list/edit/a')
      },
    ],
    ['it is dismissed', (wrapper) => dismiss(wrapper)],
    ['what showed it is gone', (wrapper) => wrapper.unmount()],
    [
      'it is shown anew, by a later visit',
      (wrapper, action) => {
        wrapper.unmount()
        show(action)
      },
    ],
  ])('notifies the failure of a call that still runs when %s', async (_, leave) => {
    const { errors } = recordToasts()
    const { action, fail } = makeAction()
    const wrapper = show(action)
    void action.run()
    await leave(wrapper, action)
    await flushPromises()
    await fail()
    expect(wrapper.text()).toBe('')
    expect(errors()).toEqual(['Not removed.'])

    // The next one belongs to what is on screen.
    const later = show(action)
    await flushPromises() // The router starts over once nothing uses it.
    void action.run()
    await fail()
    expect(later.text()).toBe('Not removed.')
    expect(errors()).toHaveLength(1)
  })

  it('shows the next failure after a call that succeeded since the user left', async () => {
    const { errors } = recordToasts()
    const { action, succeed, fail } = makeAction()
    const wrapper = show(action)
    void action.run()
    await router.push('/list/edit/b')
    await succeed()
    void action.run()
    await fail()
    expect(wrapper.text()).toBe('Not removed.')
    expect(errors()).toEqual([])
  })

  it('needs one of two components to show it', async () => {
    const { errors } = recordToasts()
    const { action, fail } = makeAction()
    const [first, second] = [show(action), show(action)]
    first.unmount()
    void action.run()
    await fail()
    expect(second.text()).toBe('Not removed.')
    expect(errors()).toEqual([])
  })

  it('follows a component that is given another action', async () => {
    const { errors } = recordToasts()
    const [one, other] = [makeAction('One.'), makeAction('Other.')]
    const wrapper = show(one.action)
    await wrapper.setProps({ action: other.action })
    void one.action.run()
    await one.fail()
    expect(errors()).toEqual(['One.'])
    void other.action.run()
    await other.fail()
    expect(wrapper.text()).toBe('Other.')
    expect(errors()).toHaveLength(1)
  })
})
