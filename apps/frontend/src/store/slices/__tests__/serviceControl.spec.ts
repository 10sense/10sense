import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bus } from '@/lib/bus'
import { dataSlice } from '../data'
import { serviceControlSlice } from '../serviceControl'
import { msg } from '@shared/i18n/message'

/** An Error among the statuses is a read that fails. */
function setup(statuses: (string | Error)[]) {
  const fetch = vi.fn(async () => {
    const status = statuses.shift() ?? 'unknown'
    if (status instanceof Error) throw status
    return status
  })
  const status = dataSlice<string>({ loadFailed: msg('services.unbound.errors.status'), fetch })
  const command = vi.fn(async () => ({ response: 'OK' }))
  return { control: serviceControlSlice({ status, command }), command }
}

let emit = vi.spyOn(bus, 'emit')
beforeEach(() => {
  emit.mockRestore()
  emit = vi.spyOn(bus, 'emit')
})

describe('serviceControlSlice', () => {
  it('runs the command and reads the status again', async () => {
    const { control, command } = setup(['stopped', 'running'])
    await control.load()
    expect(control.status).toBe('stopped')
    await control.run('start')
    expect(command).toHaveBeenCalledWith('start')
    expect(control.status).toBe('running')
    expect(emit).not.toHaveBeenCalled()
    expect(control.busy).toBeNull()
  })

  it('notifies when a start leaves the service stopped, as the firewall does not', async () => {
    const { control } = setup(['stopped', 'stopped'])
    await control.load()
    await control.run('restart')
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'danger',
      message: [msg('app.service_control.errors.not_running')],
    })
  })

  it('notifies when a stop leaves the service running', async () => {
    const { control } = setup(['running', 'running'])
    await control.load()
    await control.run('stop')
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'danger',
      message: [msg('app.service_control.errors.still_running')],
    })
  })

  it('notifies a failed request', async () => {
    const { control, command } = setup(['running'])
    command.mockRejectedValueOnce(new Error('down'))
    await control.run('stop')
    expect(emit).toHaveBeenCalledWith(
      'notify',
      expect.objectContaining({
        severity: 'danger',
        message: expect.arrayContaining([msg('app.service_control.errors.stop')]),
      })
    )
    expect(control.busy).toBeNull()
  })

  it('says when the last read of the status failed, until one works', async () => {
    const { control } = setup([new Error('down'), 'running', new Error('down'), 'stopped'])
    expect(control.failed).toBe(false)
    await control.load()
    expect(control.failed).toBe(true)
    await control.load()
    expect(control.failed).toBe(false)
    await control.load()
    expect(control.failed).toBe(true)
    await control.load()
    expect(control).toMatchObject({ failed: false, status: 'stopped' })
  })

  it.each([
    ['start', 'stopped'],
    ['stop', 'running'],
    ['restart', 'stopped'],
  ] as const)(
    'reports no outcome of a %s when the status after it is not known',
    async (name, before) => {
      const { control, command } = setup([before, new Error('down')])
      await control.load()
      await control.run(name)
      expect(command).toHaveBeenCalledWith(name)
      expect(control).toMatchObject({ failed: true, busy: null })
      expect(emit).not.toHaveBeenCalled()
    }
  )
})
