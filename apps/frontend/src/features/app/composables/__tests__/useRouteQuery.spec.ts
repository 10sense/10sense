import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WritableComputedRef } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { useRouteQuery } from '../useRouteQuery'

enableAutoUnmount(afterEach)

let router: Router
let tags: WritableComputedRef<string[]>
let any: WritableComputedRef<boolean>
let rule: WritableComputedRef<string>

const url = () => router.currentRoute.value.fullPath

beforeEach(async () => {
  const page = { template: '<div />' }
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/before', component: page },
      { path: '/list', component: page },
      { path: '/other', component: page },
    ],
  })
  await router.push('/before')
  await router.push('/list?tag=a&tag=b&any=1&keep=x')
  mount(
    {
      setup() {
        tags = useRouteQuery<string[]>('tag', {
          parse: (values) => values.map((value) => value.toUpperCase()),
          format: (value) => value.map((tag) => tag.toLowerCase()),
        })
        any = useRouteQuery<boolean>('any', {
          parse: ([value]) => value === '1',
          format: (value) => (value ? '1' : undefined),
        })
        rule = useRouteQuery('rule')
        return () => null
      },
    },
    { global: { plugins: [router] } }
  )
})

describe('useRouteQuery', () => {
  it.each([
    ['/list', [], false, ''],
    ['/list?tag=a&any=1&rule=r1', ['A'], true, 'r1'],
    ['/list?tag=a&tag=b&any=0&rule=', ['A', 'B'], false, ''],
    ['/list?tag&any&rule', [], false, ''],
    ['/list?rule=r1&rule=r2', [], false, 'r1'],
  ])('reads %s', async (path, tagsRead, anyRead, ruleRead) => {
    await router.push(path)
    expect(tags.value).toEqual(tagsRead)
    expect(any.value).toBe(anyRead)
    expect(rule.value).toBe(ruleRead)
  })

  it('writes a parameter as its format says, and keeps the others', async () => {
    tags.value = ['C', 'D']
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ tag: ['c', 'd'], any: '1', keep: 'x' })
    rule.value = 'r1'
    await flushPromises()
    expect(router.currentRoute.value.query.rule).toBe('r1')
    expect(router.currentRoute.value.query.keep).toBe('x')
  })

  it('removes a parameter that is empty, and only that one', async () => {
    tags.value = []
    await flushPromises()
    expect(url()).toBe('/list?any=1&keep=x')
    any.value = false
    await flushPromises()
    expect(url()).toBe('/list?keep=x')
    rule.value = 'r1'
    await flushPromises()
    rule.value = ''
    await flushPromises()
    expect(url()).toBe('/list?keep=x')
  })

  it('keeps every one of the writes in one tick, in one navigation', async () => {
    const arrived = vi.fn()
    router.afterEach((_to, _from, failure) => void (failure || arrived()))
    tags.value = ['C']
    any.value = false
    rule.value = 'r1'
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ tag: ['c'], keep: 'x', rule: 'r1' })
    expect(arrived).toHaveBeenCalledTimes(1)
  })

  describe('while a write waits for a guard', () => {
    /** Lets the latest navigation that waits through, or stops it: an older one still hangs. */
    let answer: (passes: boolean) => Promise<void>
    beforeEach(() => {
      const waiting: ((passes: boolean) => void)[] = []
      router.beforeEach(() => new Promise<boolean>((resolve) => waiting.push(resolve)))
      answer = async (passes) => {
        waiting.pop()!(passes)
        await flushPromises()
      }
    })

    it('adds a later write to it', async () => {
      any.value = false
      await flushPromises()
      rule.value = 'r1'
      await flushPromises()
      await answer(true)
      expect(url()).toBe('/list?tag=a&tag=b&keep=x&rule=r1')
    })

    it('forgets it once the page has been left', async () => {
      any.value = false
      await flushPromises()
      void router.push('/other?z=1')
      await flushPromises()
      await answer(true)
      expect(url()).toBe('/other?z=1')
      rule.value = 'r1'
      await flushPromises()
      await answer(true)
      expect(url()).toBe('/other?z=1&rule=r1')
    })

    it('forgets it once it was stopped', async () => {
      any.value = false
      await flushPromises()
      await answer(false)
      rule.value = 'r1'
      await flushPromises()
      await answer(true)
      expect(url()).toBe('/list?tag=a&tag=b&any=1&keep=x&rule=r1')
    })
  })

  it('replaces the history entry', async () => {
    any.value = false
    await flushPromises()
    rule.value = 'r1'
    await flushPromises()
    router.back()
    await flushPromises()
    expect(url()).toBe('/before')
  })
})
