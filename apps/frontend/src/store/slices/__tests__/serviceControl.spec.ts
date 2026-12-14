import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bus } from '@/lib/bus'
import { dataSlice } from '../data'
import { serviceControlSlice } from '../serviceControl'
import { msg } from '@shared/i18n/message'

function setup(statuses: string[]) {
  const fetch = vi.fn(async () => statuses.shift() ?? 'unknown')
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
})
