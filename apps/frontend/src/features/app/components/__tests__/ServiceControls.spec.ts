import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { msg } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { dataSlice, serviceControlSlice } from '@/store/slices'
import ServiceControls from '../ServiceControls.vue'

enableAutoUnmount(afterEach)

const DOWN = new Error('down')

/** The controls of a service whose status answers these in turn; an Error is a read that fails. */
async function mountControls(...statuses: (string | Error)[]) {
  const status = dataSlice<string>({
    loadFailed: msg('services.unbound.errors.status'),
    async fetch() {
      const next = statuses.shift()
      if (next === undefined) throw new Error('read once too often')
      if (next instanceof Error) throw next
      return next
    },
  })
  const command = vi.fn(async () => ({ response: 'OK' }))
  const control = serviceControlSlice({ status, command })
  const wrapper = mount(ServiceControls, { props: { control } })
  await flushPromises()
  const button = (label: string) => wrapper.get(`button[aria-label="${label} the service"]`)
  return { wrapper, control, command, button }
}

type Controls = Awaited<ReturnType<typeof mountControls>>

function expectDisabledWithoutState({ wrapper, button }: Controls) {
  expect(wrapper.findAll('button')).toHaveLength(3)
  for (const label of ['Start', 'Restart', 'Stop']) {
    expect(button(label).attributes('disabled')).toBeDefined()
    expect(button(label).classes().join(' ')).not.toMatch(/success|error/)
  }
  expect(wrapper.text()).not.toContain('Running')
  expect(wrapper.find('[role=alert]').exists()).toBe(false)
}

describe('ServiceControls', () => {
  it('shows a running service, to restart or stop', async () => {
    const { wrapper, button, command } = await mountControls('running', 'stopped')
    expect(button('Start').text()).toBe('Running')
    expect(button('Start').classes()).toContain('bg-success')
    expect(button('Start').attributes('aria-disabled')).toBe('true')
    expect(button('Restart').attributes('disabled')).toBeUndefined()
    await button('Stop').trigger('click')
    await flushPromises()
    expect(command).toHaveBeenCalledWith('stop')
    expect(wrapper.text()).not.toContain('Running')
  })

  it('shows a stopped service, to start', async () => {
    const { button, command } = await mountControls('stopped', 'running')
    expect(button('Stop').classes()).toContain('bg-error')
    expect(button('Restart').attributes('disabled')).toBeDefined()
    await button('Start').trigger('click')
    await flushPromises()
    expect(command).toHaveBeenCalledWith('start')
    expect(button('Start').text()).toBe('Running')
  })

  it.each(['disabled', 'unknown'])('shows nothing for a service that is %s', async (status) => {
    const { wrapper } = await mountControls(status)
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('shows nothing during the first load', () => {
    const status = dataSlice<string>({
      loadFailed: msg('services.unbound.errors.status'),
      fetch: () => new Promise<string>(() => undefined),
    })
    const control = serviceControlSlice({ status, command: vi.fn() })
    const wrapper = mount(ServiceControls, { props: { control } })
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('disables all buttons when the first load fails, and says nothing', async () => {
    const emit = vi.spyOn(bus, 'emit')
    expectDisabledWithoutState(await mountControls(DOWN))
    expect(emit).not.toHaveBeenCalled()
    emit.mockRestore()
  })

  it.each(['running', 'stopped', 'disabled'])(
    'does not show an earlier "%s" when a later load fails',
    async (before) => {
      const controls = await mountControls(before, DOWN)
      await controls.control.load()
      await flushPromises()
      expectDisabledWithoutState(controls)
    }
  )

  it('stays disabled while the status is read again, then shows it', async () => {
    const controls = await mountControls(DOWN, 'running')
    const reload = controls.control.load()
    await controls.wrapper.vm.$nextTick()
    expectDisabledWithoutState(controls)
    await reload
    await flushPromises()
    expect(controls.button('Start').text()).toBe('Running')
    expect(controls.button('Stop').attributes('disabled')).toBeUndefined()
  })

  it('disables all buttons when the status after a command is not known', async () => {
    const controls = await mountControls('running', DOWN)
    await controls.button('Stop').trigger('click')
    await flushPromises()
    expectDisabledWithoutState(controls)
  })
})
