import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { keepHistoryInStep } from '../historyInStep'
import { answerLeave, installLeaveGuard, isAskingToLeave } from '../leaveGuard'
import { dirtyForm, go, path, router, setUp, tearDown } from './guardedRouter'

// In the app's order: the guard first.
beforeEach(() => setUp(installLeaveGuard, keepHistoryInStep))
afterEach(tearDown)

it('asks on browser back, and stays at the same place in the history', async () => {
  dirtyForm()
  router.back()
  await flushPromises()
  expect(isAskingToLeave.value).toBe(true)
  answerLeave(false)
  await flushPromises()
  expect(path()).toBe('/a')
  expect(router.options.history.location).toBe('/a')
  router.back()
  await flushPromises()
  answerLeave(true)
  await flushPromises()
  expect(path()).toBe('/start')
})

describe('browser back and forward while it asks', () => {
  const place = () => router.options.history.location

  beforeEach(async () => {
    await router.push('/c')
    dirtyForm()
    router.back()
    await flushPromises()
  })

  it('goes back twice, to where the history is', async () => {
    router.back()
    await flushPromises()
    expect(isAskingToLeave.value).toBe(true)
    answerLeave(true)
    await flushPromises()
    expect(path()).toBe('/start')
    expect(place()).toBe('/start')
  })

  it('stays, where the history is, when kept after going back twice', async () => {
    router.back()
    await flushPromises()
    answerLeave(false)
    await flushPromises()
    expect(path()).toBe('/c')
    expect(place()).toBe('/c')
  })

  it('puts the history back when a navigation to where the user is closes the question', async () => {
    await go('/c')
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/c')
    expect(place()).toBe('/c')
  })

  it('closes the question on forward, back where the user is', async () => {
    router.forward()
    await flushPromises()
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/c')
    expect(place()).toBe('/c')
    router.back()
    await flushPromises()
    answerLeave(true)
    await flushPromises()
    expect(path()).toBe('/a')
    expect(place()).toBe('/a')
  })
})
