import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { msg } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { recordToasts } from '@/tests/toasts'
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

  describe('a command that failed', () => {
    // In Vuetify's overlay container, outside the wrapper.
    const popovers = () => [...document.querySelectorAll<HTMLElement>('.error-popover')]
    /** The one that is open. */
    async function popover() {
      await vi.waitFor(() => expect(popovers()).toHaveLength(1))
      return popovers()[0]!
    }
    const describedBy = (button: { attributes(name: string): string | undefined }) =>
      document.getElementById(button.attributes('aria-describedby') ?? '')

    it('says why in a popover at its button, and not in a toast', async () => {
      const { toasts } = recordToasts()
      const { button } = await mountControls('running', 'running')
      await button('Stop').trigger('click')
      await flushPromises()
      const open = await popover()
      expect(open.textContent).toContain('still running')
      expect(open.contains(describedBy(button('Stop')))).toBe(true)
      expect(describedBy(button('Restart'))).toBeNull()
      expect(toasts).toEqual([])
    })

    it('moves to the button of the next command that fails', async () => {
      const { button, command } = await mountControls('running', 'running')
      await button('Stop').trigger('click')
      await flushPromises()
      command.mockRejectedValueOnce(DOWN)
      await button('Restart').trigger('click')
      await flushPromises()
      expect(describedBy(button('Stop'))).toBeNull()
      expect(describedBy(button('Restart'))?.textContent).toContain('Could not restart')
    })

    it('is gone once the next command has worked', async () => {
      const { button } = await mountControls('running', 'running', 'stopped')
      await button('Stop').trigger('click')
      await flushPromises()
      await popover()
      await button('Stop').trigger('click')
      await flushPromises()
      await vi.waitFor(() => expect(popovers()).toHaveLength(0))
    })

    it.each(['disabled', 'unknown'])(
      'keeps the buttons for it when the service is %s afterwards',
      async (after) => {
        const { wrapper, button } = await mountControls('running', after)
        await button('Restart').trigger('click')
        await flushPromises()
        expect(wrapper.findAll('button')).toHaveLength(3)
        expect(describedBy(button('Restart'))?.textContent).toContain('did not stay up')
      }
    )

    it('drops the error when the user closes the popover', async () => {
      const { control, button } = await mountControls('running', 'running')
      await button('Stop').trigger('click')
      await flushPromises()
      const open = await popover()
      open.querySelector<HTMLButtonElement>('button[aria-label="Close"]')!.click()
      expect(control.error).toBeNull()
      await vi.waitFor(() => expect(popovers()).toHaveLength(0))
    })

    it('drops the error when the page is left, so that it is not there on the next visit', async () => {
      const { wrapper, control } = await mountControls('running', 'running')
      await wrapper.get('button[aria-label="Stop the service"]').trigger('click')
      await flushPromises()
      expect(control.error).not.toBeNull()
      wrapper.unmount()
      expect(control.error).toBeNull()
    })

    it('is a toast when the command fails after the page is left, and no popover on the next visit', async () => {
      const { errors } = recordToasts()
      const { wrapper, control, command, button } = await mountControls('running')
      let fail = () => {}
      command.mockImplementationOnce(() => new Promise((_, reject) => (fail = () => reject(DOWN))))
      await button('Stop').trigger('click')
      wrapper.unmount()
      fail()
      await flushPromises()
      expect(errors()).toEqual([expect.stringContaining('Could not stop the service.')])

      mount(ServiceControls, { props: { control } })
      await flushPromises()
      expect(control.error).toBeNull()
      expect(popovers()).toHaveLength(0)
    })

    it('closes when the service gets to run by other means', async () => {
      const { control, button } = await mountControls('stopped', 'stopped', 'running')
      await button('Start').trigger('click')
      await flushPromises()
      await popover()
      await control.load()
      await vi.waitFor(() => expect(popovers()).toHaveLength(0))
      expect(button('Start').text()).toBe('Running')
    })

    it('shows no popover for a control that does not hold its error', async () => {
      const run = vi.fn(async () => undefined)
      const wrapper = mount(ServiceControls, {
        props: { control: { status: 'running', busy: null, run } },
      })
      await wrapper.get('button[aria-label="Stop the service"]').trigger('click')
      await flushPromises()
      expect(run).toHaveBeenCalledWith('stop')
      expect(popovers()).toHaveLength(0)
      expect(wrapper.find('[aria-describedby]').exists()).toBe(false)
    })
  })
})
