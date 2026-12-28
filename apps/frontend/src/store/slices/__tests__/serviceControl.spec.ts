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

  it('holds the error when a start leaves the service stopped, as the firewall does not say so', async () => {
    const { control } = setup(['stopped', 'stopped'])
    await control.load()
    await control.run('restart')
    expect(control.error).toEqual({
      command: 'restart',
      message: [msg('app.service_control.errors.not_running')],
    })
    // For whoever shows it; a toast only when nobody does (see actionFailures).
    expect(emit).toHaveBeenCalledExactlyOnceWith('action:failed', {
      action: control,
      message: [msg('app.service_control.errors.not_running')],
    })
  })

  it('holds the error when a stop leaves the service running', async () => {
    const { control } = setup(['running', 'running'])
    await control.load()
    await control.run('stop')
    expect(control.error).toEqual({
      command: 'stop',
      message: [msg('app.service_control.errors.still_running')],
    })
    expect(emit).not.toHaveBeenCalledWith('notify', expect.anything())
  })

  it('holds the error of a failed request', async () => {
    const { control, command } = setup(['running'])
    command.mockRejectedValueOnce(new Error('down'))
    await control.run('stop')
    expect(control.error).toEqual({
      command: 'stop',
      message: expect.arrayContaining([msg('app.service_control.errors.stop')]),
    })
    expect(emit).not.toHaveBeenCalledWith('notify', expect.anything())
    expect(control.busy).toBeNull()
  })

  it('drops the error as the next command starts, and holds only that of the next', async () => {
    const { control, command } = setup(['running', 'running', 'running', 'stopped'])
    await control.load()
    await control.run('stop')
    expect(control.error?.command).toBe('stop')

    let release = () => {}
    command.mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve({ response: 'OK' })))
    )
    const restart = control.run('restart')
    expect(control.error).toBeNull()
    release()
    await restart
    expect(control.error).toBeNull()

    command.mockRejectedValueOnce(new Error('down'))
    await control.run('start')
    expect(control.error?.command).toBe('start')
  })

  it.each([
    ['a start', 'start', ['stopped', 'stopped', 'running']],
    ['a stop', 'stop', ['running', 'running', 'stopped']],
  ] as const)(
    'drops the error of %s when the status then changes by other means',
    async (_, command, statuses) => {
      const { control } = setup([...statuses])
      await control.load()
      await control.run(command)
      expect(control.error).not.toBeNull()
      // As an apply of the service's settings does.
      await control.load()
      expect(control.error).toBeNull()
    }
  )

  it('keeps the error while the status is read again and is the same', async () => {
    const { control } = setup(['running', 'running', 'running'])
    await control.load()
    await control.run('stop')
    await control.load()
    expect(control.error?.command).toBe('stop')
  })

  it('drops the error when it is dismissed', async () => {
    const { control } = setup(['running', 'running'])
    await control.load()
    await control.run('stop')
    control.dismiss()
    expect(control.error).toBeNull()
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
      expect(control).toMatchObject({ failed: true, busy: null, error: null })
      expect(emit).not.toHaveBeenCalled()
    }
  )
})
