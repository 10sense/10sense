import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { reactive } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { text } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { actionSlice } from '@/store/slices'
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
    const { action, wrapper } = mountError()
    wrapper.unmount()
    const emit = vi.spyOn(bus, 'emit')
    onTestFinished(() => emit.mockRestore())
    await action.run()
    expect(action.error).toBeNull()
    expect(emit).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['the drawer shows another record', () => router.push('/list/edit/b')],
    ['it is gone', async (unmount: () => void) => unmount()],
  ])('drops the error when %s', async (_, leave) => {
    const { action, wrapper } = mountError()
    await action.run()
    await leave(() => wrapper.unmount())
    await flushPromises()
    expect(action.error).toBeNull()
  })

  it('keeps the error during a jump within the page', async () => {
    const { action } = mountError()
    await action.run()
    await router.push('/list/edit/a#main-content')
    await flushPromises()
    expect(action.error).not.toBeNull()
  })
})
