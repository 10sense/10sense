import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, shallowRef } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useConnectionStore } from '../../stores/connectionStore'
import { useExpectedDowntime } from '../useExpectedDowntime'

vi.mock('@/lib/api', () => ({ recheck: vi.fn() }))

beforeEach(() => setActivePinia(createPinia()))

function host(active: () => boolean) {
  return mount(
    defineComponent({
      setup() {
        useExpectedDowntime(active)
        return () => null
      },
    })
  )
}

describe('useExpectedDowntime', () => {
  it('expects downtime while active', async () => {
    const connection = useConnectionStore()
    const active = shallowRef(false)
    host(() => active.value)
    expect(connection.downtimeExpected).toBe(false)

    active.value = true
    await nextTick()
    expect(connection.downtimeExpected).toBe(true)

    active.value = false
    await nextTick()
    expect(connection.downtimeExpected).toBe(false)
  })

  it('lets go when its component goes, also mid-reboot', () => {
    const connection = useConnectionStore()
    const wrapper = host(() => true)
    expect(connection.downtimeExpected).toBe(true)

    wrapper.unmount()
    expect(connection.downtimeExpected).toBe(false)
  })
})
