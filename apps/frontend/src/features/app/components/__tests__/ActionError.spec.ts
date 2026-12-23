import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { text } from '@shared/i18n/message'
import { actionSlice } from '@/store/slices'
import { recordToasts } from '@/tests/toasts'
import ActionError from '../ActionError.vue'

enableAutoUnmount(afterEach)

let router: Router
beforeEach(async () => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/list/edit/a')
})

// The real slice: the component's contract is with it.
const newAction = () =>
  reactive(actionSlice<[]>({ failed: text('Not removed.'), run: async () => [text('In use.')] }))

const mountError = (action = newAction()) => ({
  action,
  wrapper: mount(ActionError, { props: { action }, global: { plugins: [router] } }),
})

describe('ActionError', () => {
  it('announces the error in a live region that is already there', async () => {
    const { action, wrapper } = mountError()
    const region = wrapper.get('[role=alert]').element
    expect(region.textContent).toBe('')
    await action.run()
    await flushPromises()
    expect(wrapper.get('[role=alert]').element).toBe(region)
    expect(region.textContent).toBe('Not removed. In use.')
  })

  it('leaves a failure to a notification once it is gone', async () => {
    const { errors } = recordToasts()
    const { action, wrapper } = mountError()
    wrapper.unmount()
    await action.run()
    expect(errors()).toEqual(['Not removed. In use.'])
  })

  it('drops the error when the drawer shows another record', async () => {
    const { action, wrapper } = mountError()
    await action.run()
    await router.push('/list/edit/b')
    await flushPromises()
    expect(wrapper.text()).toBe('')
  })

  it('does not show an earlier error on a later visit', async () => {
    const { action, wrapper } = mountError()
    await action.run()
    wrapper.unmount()
    expect(mountError(action).wrapper.text()).toBe('')
  })

  it('keeps the error during a jump within the page', async () => {
    const { action, wrapper } = mountError()
    await action.run()
    await router.push('/list/edit/a#main-content')
    await flushPromises()
    expect(wrapper.text()).toBe('Not removed. In use.')
  })
})
