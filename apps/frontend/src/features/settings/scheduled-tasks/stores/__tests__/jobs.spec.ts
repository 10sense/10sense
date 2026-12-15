import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { rendered, rendersAs } from '@/tests/messages'
import capturedSearch from '@/tests/fixtures/settings/cron-settings-search_jobs.json'
import searchFixture from '@/tests/fixtures/settings/cron-settings-search_jobs.handmade.json'
import itemFixture from '@/tests/fixtures/settings/cron-settings-get_job.handmade.json'
import { useJobsStore } from '../jobs'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const emit = vi.spyOn(bus, 'emit')
const [nightlyId, idsId, renewId] = searchFixture.rows.map(({ uuid }) => uuid) as [
  string,
  string,
  string,
]
const noneSelected = Object.fromEntries(
  Object.entries(itemFixture.job.command).map(([key, option]) => [key, { ...option, selected: 0 }])
)

const item = (changes: object) => ({ job: { ...itemFixture.job, ...changes } })
const httpError = (status: number, data: unknown = {}) =>
  new AxiosError('failed', undefined, undefined, undefined, { status, data } as AxiosResponse)

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  emit.mockClear()
  vi.mocked(getJson).mockReset().mockResolvedValue(itemFixture)
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
})

describe('jobs list', () => {
  it('loads the jobs, with the description of their command or else the command itself', async () => {
    const { list } = useJobsStore()
    await list.load()
    expect(postSearch).toHaveBeenCalledExactlyOnceWith('/cron/settings/search_jobs')
    expect(list.rows).toEqual([
      {
        id: nightlyId,
        command: 'Automatic firmware update',
        minutes: '0',
        hours: '3',
        description: 'Nightly update',
      },
      {
        id: idsId,
        command: 'Update and reload intrusion detection rules',
        minutes: '0',
        hours: '0',
        description: 'ids rule updates',
      },
      {
        id: renewId,
        command: 'acmeclient cron-auto-renew',
        minutes: '*/15',
        hours: '*',
        description: 'Renew certificates',
      },
    ])
  })

  it('reads the captured answer of a firewall without jobs', async () => {
    vi.mocked(postSearch).mockResolvedValue(capturedSearch)
    const { list } = useJobsStore()
    await list.load()
    expect(list.error).toBeNull()
    expect(list.rows).toEqual([])
  })

  it.each([
    [403, 'The API key lacks the privilege for this action.'],
    [500, 'Check the connection to the firewall.'],
  ])('reports a load that fails with %s', async (status, cause) => {
    vi.mocked(postSearch).mockRejectedValue(httpError(status))
    const { list } = useJobsStore()
    await list.load()
    expect(rendered(list.error)).toBe(`Could not load the jobs. ${cause}`)
    expect(list.loading).toBe(false)
  })

  it('is not overwritten by a slower, older load', async () => {
    let answerFirst!: (value: unknown) => void
    vi.mocked(postSearch).mockReturnValueOnce(new Promise((resolve) => (answerFirst = resolve)))
    const { list } = useJobsStore()
    const first = list.load()
    await list.load()
    answerFirst({ rows: [] })
    await first
    expect(list.rows).toHaveLength(3)
  })
})

describe('jobs editor', () => {
  it('reads a job', async () => {
    const { editor } = useJobsStore()
    await editor.open(nightlyId)
    expect(getJson).toHaveBeenCalledExactlyOnceWith('/cron/settings/get_job/{uuid}', {
      uuid: nightlyId,
    })
    expect(postSearch).not.toHaveBeenCalled()
    expect(editor.detail).toEqual({
      id: nightlyId,
      form: {
        enabled: true,
        description: 'Nightly update',
        command: 'firmware auto-update',
        minutes: '0',
        hours: '3',
        days: '*',
        months: '*',
        weekdays: '*',
        parameters: '',
        origin: 'cron',
      },
      options: {
        command: [
          { value: 'firmware auto-update', label: 'Automatic firmware update' },
          { value: 'interface reconfigure', label: 'Periodic interface reset' },
          { value: 'system remote backup', label: 'Remote backup' },
          { value: 'ids update', label: 'Update and reload intrusion detection rules' },
        ],
      },
    })
  })

  it('tells a job that another module created', async () => {
    vi.mocked(getJson).mockResolvedValue(item({ origin: 'IDS' }))
    const { editor } = useJobsStore()
    await editor.open(idsId)
    expect(editor.detail?.form.origin).toBe('IDS')
  })

  it('saves the fields of the drawer, reloads the list and waits for Apply', async () => {
    const { editor, list, apply } = useJobsStore()
    await editor.open(nightlyId)
    const form = {
      enabled: false,
      description: 'Backup',
      command: 'system remote backup',
      minutes: '*/15',
      hours: '1,3',
      days: 'L',
      months: 'JAN-MAR',
      weekdays: '1-5',
      parameters: 'one\ntwo words\n',
    }
    expect(await editor.save(form)).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/cron/settings/set_job/{uuid}',
      { job: { ...form, enabled: '0' } },
      { uuid: nightlyId }
    )
    expect(list.rows).toHaveLength(3)
    expect(apply.pending).toBe(true)
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Job "Backup" saved. Apply changes to activate.'),
    })
  })

  it('creates a job, for which a command has to be chosen', async () => {
    vi.mocked(getJson).mockResolvedValue(item({ description: '', command: noneSelected }))
    const { editor, apply } = useJobsStore()
    await editor.open()
    expect(getJson).toHaveBeenCalledExactlyOnceWith('/cron/settings/get_job')
    expect(postSearch).not.toHaveBeenCalled()
    expect(editor.detail?.form).toMatchObject({ command: '', hours: '3', enabled: true })

    const form = { ...editor.detail!.form, description: 'New', command: 'ids update' }
    expect(await editor.save(form)).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith('/cron/settings/add_job', {
      job: {
        enabled: '1',
        description: 'New',
        command: 'ids update',
        minutes: '0',
        hours: '3',
        days: '*',
        months: '*',
        weekdays: '*',
        parameters: '',
      },
    })
    expect(apply.pending).toBe(true)
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Job "New" created. Apply changes to activate.'),
    })
  })

  // get_job then selects no option at all, and does not tell what the command was.
  it.each([
    ['is gone', noneSelected],
    ['list is empty', []],
  ])('keeps the command of a job when it %s', async (_, command) => {
    vi.mocked(getJson).mockResolvedValue(item({ command }))
    const { editor } = useJobsStore()
    await editor.open(renewId)
    expect(editor.detail).toMatchObject({
      form: { command: 'acmeclient cron-auto-renew' },
    })
    expect(editor.detail?.options.command?.[0]).toEqual({
      value: 'acmeclient cron-auto-renew',
      label: 'No longer available: acmeclient cron-auto-renew',
    })
    expect(await editor.save({ ...editor.detail!.form, enabled: false })).toBe(true)
    expect(vi.mocked(postJson).mock.calls[0]![1]).toMatchObject({
      job: { command: 'acmeclient cron-auto-renew', enabled: '0' },
    })
  })

  describe('the check of a job whose command the firewall no longer has', () => {
    const rejected = {
      result: 'failed',
      validations: {
        'job.command': 'Option not in list.',
        'job.minutes': 'Not a minute.',
      },
    }

    it('lets the command pass, as a save does, and keeps the other messages', async () => {
      vi.mocked(getJson).mockResolvedValue(item({ command: noneSelected }))
      const { editor } = useJobsStore()
      await editor.open(renewId)
      vi.mocked(postJson).mockResolvedValue(rejected)
      expect(await editor.verify!({ ...editor.detail!.form, minutes: '70' })).toEqual({
        minutes: 'Not a minute.',
      })
      vi.mocked(postJson).mockResolvedValue({
        result: 'failed',
        validations: { 'job.command': 'Option not in list.' },
      })
      expect(await editor.verify!(editor.detail!.form)).toEqual({})
    })

    it('speaks again once another command is chosen', async () => {
      vi.mocked(getJson).mockResolvedValue(item({ command: noneSelected }))
      const { editor } = useJobsStore()
      await editor.open(renewId)
      vi.mocked(postJson).mockResolvedValue(rejected)
      expect(
        await editor.verify!({ ...editor.detail!.form, command: 'firmware auto-update' })
      ).toMatchObject({ command: 'Option not in list.' })
    })

    it('does not touch the message of a command that was never missing', async () => {
      const { editor } = useJobsStore()
      await editor.open(nightlyId)
      vi.mocked(postJson).mockResolvedValue(rejected)
      expect(await editor.verify!(editor.detail!.form)).toMatchObject({
        command: 'Option not in list.',
      })
    })
  })

  it('does not look for the command of a job that has one, nor of a new job', async () => {
    const { editor } = useJobsStore()
    await editor.open(nightlyId)
    vi.mocked(getJson).mockResolvedValue(item({ command: noneSelected }))
    await editor.open()
    expect(postSearch).not.toHaveBeenCalled()
  })

  it('has the firewall check a job without saving it', async () => {
    const { editor } = useJobsStore()
    await editor.open(nightlyId)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: {
        'job.minutes':
          'Value needs to be between 0 and 59; multiple values, ranges, steps and asterisk are supported (ex. 1,10,20,30 or 1-30).',
      },
    })
    expect(await editor.verify!({ ...editor.detail!.form, minutes: '60' })).toEqual({
      minutes: expect.stringMatching(/^Value needs to be between 0 and 59/),
    })
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      {
        job: {
          enabled: '1',
          description: 'Nightly update',
          command: 'firmware auto-update',
          minutes: '60',
          hours: '3',
          days: '*',
          months: '*',
          weekdays: '*',
          parameters: '',
        },
      },
      { module: 'cron', controller: 'settings', path: 'jobs.job', uuid: nightlyId }
    )
  })

  it('puts a rejected field next to the field, and leaves nothing to apply', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'job.minutes': 'Bad minutes.' },
    })
    const { editor, apply } = useJobsStore()
    await editor.open(nightlyId)
    expect(await editor.save(editor.detail!.form)).toBe(false)
    expect(editor.validations).toEqual({ minutes: 'Bad minutes.' })
    expect(editor.saveError).toBeNull()
    expect(apply.pending).toBe(false)
  })

  it.each([
    [{ result: 'failed' }, 'The firewall did not save the job.'],
    [
      { result: 'failed', validations: { 'job.who': 'Bad user.' } },
      'The firewall did not save the job. who: Bad user.',
    ],
  ])('reports a rejection that no field shows', async (answer, message) => {
    vi.mocked(postJson).mockResolvedValue(answer)
    const { editor } = useJobsStore()
    await editor.open(nightlyId)
    await editor.save(editor.detail!.form)
    expect(rendered(editor.saveError)).toBe(message)
  })

  it('reports a job that cannot be loaded or saved', async () => {
    const forbidden = 'The API key lacks the privilege for this action.'
    vi.mocked(getJson).mockRejectedValueOnce(httpError(403))
    vi.mocked(postJson).mockRejectedValue(httpError(403))
    const { editor } = useJobsStore()
    await editor.open(nightlyId)
    expect(rendered(editor.loadError)).toBe(`Could not load the job. ${forbidden}`)
    expect(editor.loading).toBe(false)

    await editor.open(nightlyId)
    await editor.save(editor.detail!.form)
    expect(rendered(editor.saveError)).toBe(`Could not save the job. ${forbidden}`)
    expect(editor.saving).toBe(false)
  })
})

describe('jobs removal', () => {
  it('removes the job, reloads the list and waits for Apply', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    const { removal, apply } = useJobsStore()
    expect(await removal.run('u1', 'Nightly')).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/cron/settings/del_job/{uuid}',
      {},
      { uuid: 'u1' }
    )
    expect(postSearch).toHaveBeenCalledOnce()
    expect(apply.pending).toBe(true)
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Job "Nightly" removed. Apply changes to activate.'),
    })
  })

  it('reports a job that was not removed', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'not found' })
    const { removal, apply } = useJobsStore()
    removal.attach()
    expect(await removal.run('u1', 'Nightly')).toBe(false)
    expect(rendered(removal.error)).toBe('Could not remove job "Nightly".')
    expect(apply.pending).toBe(false)
  })

  it("shows the firewall's refusal as it is", async () => {
    const errorMessage = 'Cannot delete this automatically registered cron job.'
    vi.mocked(postJson).mockRejectedValue(httpError(500, { errorMessage }))
    const { removal } = useJobsStore()
    removal.attach()
    await removal.run('u1', 'ids rule updates')
    expect(rendered(removal.error)).toBe(errorMessage)
  })
})

describe('applying job changes', () => {
  it('restarts cron, and only a success ends the pending state', async () => {
    const { apply } = useJobsStore()
    apply.mark()
    vi.mocked(postJson).mockResolvedValueOnce({ status: 'failed' })
    await apply.apply()
    expect(apply.pending).toBe(true)
    vi.mocked(postJson).mockRejectedValueOnce(httpError(500))
    await apply.apply()
    expect(apply.pending).toBe(true)
    vi.mocked(postJson).mockResolvedValueOnce({ status: 'ok' })
    await apply.apply()
    expect(apply.pending).toBe(false)
    expect(vi.mocked(postJson).mock.calls).toEqual(Array(3).fill(['/cron/service/reconfigure']))
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Job changes applied.'),
      id: 'apply:jobs',
    })
    expect(emit).toHaveBeenLastCalledWith('system:changed')
  })

  it('is still pending after a reload of the page', async () => {
    useJobsStore().apply.mark()
    await nextTick()
    setActivePinia(createPinia())
    expect(useJobsStore().apply.pending).toBe(true)
  })
})
