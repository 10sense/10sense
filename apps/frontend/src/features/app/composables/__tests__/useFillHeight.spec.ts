import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { effectScope, nextTick, shallowRef } from 'vue'
import { resizeWindow } from '@/tests/windowSize'
import { useFillHeight } from '../useFillHeight'

let observed: { callback: () => void; targets: Element[] }[] = []
class Observer {
  entry: { callback: () => void; targets: Element[] }
  constructor(callback: () => void) {
    this.entry = { callback, targets: [] }
    observed.push(this.entry)
  }
  observe(target: Element) {
    this.entry.targets.push(target)
  }
  disconnect() {}
}

let top = 100
const scope = effectScope()
beforeEach(() => {
  observed = []
  top = 100
  vi.stubGlobal('ResizeObserver', Observer)
  document.body.innerHTML =
    '<main style="padding-bottom: 64px"><div style="padding-bottom: 16px"><p></p></div></main>'
  const element = document.querySelector('p')!
  // jsdom has no layout.
  Object.defineProperty(element, 'offsetParent', { get: () => document.body })
  element.getBoundingClientRect = () => ({ top }) as DOMRect
})
afterEach(() => {
  scope.stop()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

it('fills the window below the element, less the padding around it, and at least the minimum', async () => {
  resizeWindow(1200, 800)
  const element = shallowRef<HTMLElement | null>(null)
  const height = scope.run(() => useFillHeight(element, 200))!
  expect(height.value).toBeUndefined()

  element.value = document.querySelector('p')
  await nextTick()
  const { callback, targets } = observed.at(-1)!
  expect(targets).toContain(document.querySelector('main'))
  callback()
  expect(height.value).toBe(800 - 100 - 64 - 16)

  // Something above it has grown.
  top = 150
  callback()
  expect(height.value).toBe(570)

  resizeWindow(1200, 1000)
  expect(height.value).toBe(770)
  resizeWindow(1200, 300)
  expect(height.value).toBe(200)
})
