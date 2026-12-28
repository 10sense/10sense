import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { AxiosError, type AxiosResponse } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { msg, text } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { httpError } from '@/tests/apiErrors'
import { rendered, rendersAs } from '@/tests/messages'
import {
  applySlice,
  editorSlice,
  listSlice,
  notifyBatch,
  bulkSelectionSlice,
  type EditorSlice,
} from '..'

const labels = { applied: 'routing.routes.apply.applied', id: 'apply:things' } as const
let emit = vi.spyOn(bus, 'emit')
beforeEach(() => {
  emit = vi.spyOn(bus, 'emit')
})
afterEach(() => emit.mockRestore())

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

describe('listSlice', () => {
  it('loads only what it lacks, when asked to ensure it is loaded', async () => {
    const fetch = vi.fn(async () => [{ id: 'a' }])
    const list = listSlice({ loadFailed: msg('app.interfaces.load_failed'), fetch })
    await Promise.all([list.ensureLoaded(), list.ensureLoaded()])
    await list.ensureLoaded()
    expect(list.rows).toEqual([{ id: 'a' }])
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('ensures it is loaded again after a reload that failed', async () => {
    const fetch = vi
      .fn<() => Promise<{ id: string }[]>>()
      .mockResolvedValueOnce([{ id: 'a' }])
      .mockRejectedValueOnce(httpError(500))
      .mockResolvedValue([{ id: 'b' }])
    const list = listSlice({ loadFailed: msg('app.interfaces.load_failed'), fetch })
    await list.load()
    await list.load()
    expect(list.error).not.toBeNull()
    await list.ensureLoaded()
    expect(list.rows).toEqual([{ id: 'b' }])
    expect(list.error).toBeNull()
  })

  it('loads quietly once the firewall has answered, and stands back while another load runs', async () => {
    const answers: ((rows: number[]) => void)[] = []
    const fetch = vi.fn(() => new Promise<number[]>((resolve) => answers.push(resolve)))
    const list = listSlice<number>({ loadFailed: msg('routing.routes.errors.load'), fetch })
    // Nothing to keep showing yet: the first one shows.
    const first = list.loadQuietly()
    expect(list.loading).toBe(true)
    await list.loadQuietly()
    expect(fetch).toHaveBeenCalledOnce()
    answers[0]!([])
    await first
    expect(list.loading).toBe(false)

    const poll = list.loadQuietly()
    expect(list.loading).toBe(false)
    answers[1]!([1])
    await poll
    expect(list.rows).toEqual([1])

    // After `clear`, a quiet load is a first one again.
    list.clear()
    void list.loadQuietly()
    expect(fetch).toHaveBeenCalledTimes(3)
    expect(list.loading).toBe(true)
  })

  it('loads rows and passes the previous rows to fetch', async () => {
    const seen: number[][] = []
    const list = listSlice<number>({
      loadFailed: msg('routing.routes.errors.load'),
      fetch: async (previous) => {
        seen.push([...previous])
        return [previous.length + 1]
      },
    })
    await list.load()
    await list.load()
    expect(list.rows).toEqual([2])
    expect(seen).toEqual([[], [1]])
    expect(list.error).toBeNull()
  })

  it('says whether it is empty only once the firewall has answered, and through reloads', async () => {
    let answer: number[] = []
    let fail = false
    const list = listSlice<number>({
      loadFailed: msg('routing.routes.errors.load'),
      fetch: async () => {
        if (fail) throw new Error('down')
        return answer
      },
    })
    expect(list).toMatchObject({ empty: null, attempted: false })
    const first = list.load()
    expect(list).toMatchObject({ empty: null, attempted: false })
    await first
    expect(list.empty).toBe(true)
    answer = [1]
    const reload = list.load()
    expect(list.empty).toBe(true)
    await reload
    expect(list.empty).toBe(false)
    fail = true
    answer = []
    await list.load()
    expect(list.empty).toBe(false)
  })

  it('does not know whether it is empty after a first load that failed', async () => {
    const fetch = vi.fn<() => Promise<number[]>>().mockRejectedValueOnce(new Error('down'))
    const list = listSlice<number>({ loadFailed: msg('routing.routes.errors.load'), fetch })
    await list.load()
    expect(list).toMatchObject({ empty: null, loaded: false, attempted: true })
    expect(list.error).not.toBeNull()
    fetch.mockResolvedValue([])
    await list.load()
    expect(list).toMatchObject({ empty: true, loaded: true, attempted: true, error: null })
    list.clear()
    expect(list.attempted).toBe(false)
  })

  it('clears back to before the first answer, dropping a load that runs', async () => {
    const late = deferred<number[]>()
    const fetch = vi.fn<() => Promise<number[]>>().mockResolvedValueOnce([1])
    const list = listSlice<number>({ loadFailed: msg('routing.routes.errors.load'), fetch })
    await list.load()
    fetch.mockReturnValueOnce(late.promise)
    const load = list.load()
    list.clear()
    expect(list).toMatchObject({ rows: [], empty: null, loaded: false, loading: false })
    late.resolve([2])
    await load
    expect(list).toMatchObject({ rows: [], empty: null, loaded: false })
  })

  it('reports a failure and keeps the rows', async () => {
    let fail = false
    const list = listSlice<number>({
      loadFailed: msg('routing.routes.errors.load'),
      fetch: async () => {
        if (fail) throw new Error('down')
        return [1]
      },
    })
    await list.load()
    fail = true
    await list.load()
    expect(list.rows).toEqual([1])
    expect(rendered(list.error)).toBe(
      'Could not load the routes. The firewall sent an unexpected answer.'
    )
    expect(list.loading).toBe(false)
  })

  it('lets only the newest load write state', async () => {
    const first = deferred<number[]>()
    const second = deferred<number[]>()
    const calls = [first, second]
    const list = listSlice<number>({
      loadFailed: msg('routing.routes.errors.load'),
      fetch: () => calls.shift()!.promise,
    })
    const a = list.load()
    const b = list.load()
    second.resolve([2])
    await b
    first.resolve([1])
    await a
    expect(list.rows).toEqual([2])
    expect(list.loading).toBe(false)
  })

  it('keeps its error until the next answer, or until cleared', async () => {
    const next = deferred<number[]>()
    const fetch = vi.fn().mockRejectedValueOnce(httpError(403)).mockReturnValueOnce(next.promise)
    const slice = listSlice<number>({ loadFailed: msg('app.interfaces.load_failed'), fetch })
    await slice.load()
    const reload = slice.load()
    expect(slice.error).not.toBeNull()
    next.resolve([1])
    await reload
    expect(slice).toMatchObject({ error: null })
    fetch.mockRejectedValueOnce(httpError(403))
    await slice.load()
    expect(slice.error).not.toBeNull()
    slice.clear()
    expect(slice).toMatchObject({ error: null })
  })

  it('has the error of a quiet load too', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(httpError(403)).mockResolvedValueOnce([1])
    const slice = listSlice<number>({ loadFailed: msg('app.interfaces.load_failed'), fetch })
    await slice.loadQuietly()
    expect(slice.error).not.toBeNull()
    await slice.loadQuietly()
    expect(slice.error).toBeNull()
  })
})

interface Detail {
  id: string | null
  form: Form
}
interface Form {
  name: string
}

function makeEditor(write: (d: Detail, f: Form) => Promise<unknown>, extra = {}) {
  const saved: string[] = []
  const editor = editorSlice<Form, Detail>({
    errors: {
      load: msg('routing.routes.errors.load_one'),
      save: msg('routing.routes.errors.save'),
      rejected: msg('routing.routes.errors.rejected'),
    },
    notify: { created: 'routing.routes.notify.created', saved: 'routing.routes.notify.saved' },
    prefix: 'thing',
    read: async (id) => ({ id: id ?? null, form: { name: 'loaded' } }),
    write,
    describe: (form) => form.name,
    onSaved: () => {
      saved.push('saved')
    },
    ...extra,
  })
  return { editor, saved }
}

describe('editorSlice', () => {
  it('opens a record and saves it', async () => {
    const { editor, saved } = makeEditor(async () => ({ result: 'saved' }))
    await editor.open('a')
    expect(editor.detail).toMatchObject({ id: 'a' })
    expect(await editor.save({ name: 'x' })).toBe(true)
    expect(saved).toEqual(['saved'])
    expect(editor.saving).toBe(false)
  })

  it('loads the defaults to compare a record with, quietly', async () => {
    const read = vi.fn(async (id?: string) => ({
      id: id ?? null,
      form: { name: id ?? 'default' },
    }))
    const { editor } = makeEditor(async () => ({ result: 'saved' }), { read })
    await editor.open('a')
    expect(editor.defaults).toBeNull()
    await editor.loadDefaults!()
    expect(editor.defaults).toEqual({ name: 'default' })
    editor.close()
    expect(editor.defaults).toBeNull()

    // Those of a new record are what it opened with.
    await editor.open()
    read.mockClear()
    await editor.loadDefaults!()
    expect(editor.defaults).toEqual({ name: 'default' })
    expect(read).not.toHaveBeenCalled()

    await editor.open('b')
    read.mockRejectedValueOnce(new Error('offline'))
    await editor.loadDefaults!()
    expect(editor.defaults).toBeNull()
    expect(editor.loadError).toBeNull()
  })

  it('drops defaults that arrive once the record is closed', async () => {
    const late = deferred<{ id: null; form: Form }>()
    const { editor } = makeEditor(async () => ({ result: 'saved' }), {
      read: (id?: string) => (id ? Promise.resolve({ id, form: { name: id } }) : late.promise),
    })
    await editor.open('a')
    const loading = editor.loadDefaults!()
    editor.close()
    late.resolve({ id: null, form: { name: 'default' } })
    await loading
    expect(editor.defaults).toBeNull()
  })

  it('notifies created or saved, with what onSaved adds', async () => {
    const { editor } = makeEditor(async () => ({ result: 'saved' }))
    await editor.open()
    await editor.save({ name: 'new' })
    expect(emit).toHaveBeenLastCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Route "new" created. Apply to activate.'),
    })

    const more = makeEditor(async () => ({ result: 'saved' }), {
      onSaved: () => ({
        key: 'routing.gateway_groups.notify.saved_removed' as const,
        params: { removed: 'x' },
      }),
    })
    await more.editor.open('a')
    await more.editor.save({ name: 'old' })
    expect(emit).toHaveBeenLastCalledWith('notify', {
      severity: 'success',
      message: rendersAs(
        'Gateway group "old" saved without x, which are disabled or no longer exist. Apply to activate.'
      ),
    })
  })

  it('lists the save in its source and notifies it, with `apply`', async () => {
    const apply = applySlice({ ...labels, run: async () => ({ status: 'ok' }) })
    const { editor } = makeEditor(async () => ({ result: 'saved' }), { apply })
    await editor.open()
    await editor.save({ name: 'new' })
    expect(apply.pending).toBe(true)
    const saved = {
      severity: 'success',
      message: rendersAs('Route "new" created. Apply to activate.'),
    }
    expect(apply.changes).toEqual([saved])
    expect(emit.mock.calls).toEqual([['notify', saved]])
  })

  it('does not mark its source for a rejected save', async () => {
    const apply = applySlice({ ...labels, run: async () => ({ status: 'ok' }) })
    const { editor } = makeEditor(async () => ({ result: 'failed' }), { apply })
    await editor.open()
    await editor.save({ name: 'x' })
    expect(apply.pending).toBe(false)
  })

  it('does not notify a rejected save', async () => {
    const { editor } = makeEditor(async () => ({ result: 'failed' }))
    await editor.open()
    await editor.save({ name: 'x' })
    expect(emit).not.toHaveBeenCalled()
  })

  it('lets only the newest open write state', async () => {
    const first = deferred<Detail>()
    const second = deferred<Detail>()
    const calls = [first, second]
    const editor = editorSlice<Form, Detail>({
      errors: {
        load: msg('routing.routes.errors.load_one'),
        save: msg('routing.routes.errors.save'),
        rejected: msg('routing.routes.errors.rejected'),
      },
      notify: { created: 'routing.routes.notify.created', saved: 'routing.routes.notify.saved' },
      prefix: 'thing',
      read: () => calls.shift()!.promise,
      write: async () => ({ result: 'saved' }),
      describe: () => '',
      onSaved: () => {},
    })
    const a = editor.open('a')
    const b = editor.open('b')
    second.resolve({ id: 'b', form: { name: 'b' } })
    await b
    first.resolve({ id: 'a', form: { name: 'a' } })
    await a
    expect(editor.detail).toMatchObject({ id: 'b' })
    expect(editor.loading).toBe(false)
  })

  it('reports a load failure', async () => {
    const editor = editorSlice<Form, Detail>({
      errors: {
        load: msg('routing.routes.errors.load_one'),
        save: msg('routing.routes.errors.save'),
        rejected: msg('routing.routes.errors.rejected'),
      },
      notify: { created: 'routing.routes.notify.created', saved: 'routing.routes.notify.saved' },
      prefix: 'thing',
      read: async () => {
        throw new Error('down')
      },
      write: async () => ({}),
      describe: () => '',
      onSaved: () => {},
    })
    await editor.open('a')
    expect(editor.detail).toBeNull()
    expect(rendered(editor.loadError)).toContain('Could not load the route.')
  })

  it('keeps its error until it is closed or another record is opened, and has none of a save', async () => {
    const read = vi
      .fn()
      .mockRejectedValueOnce(httpError(403))
      .mockRejectedValueOnce(httpError(403))
      .mockResolvedValueOnce({ id: 'a', form: { name: 'loaded' } })
    const { editor } = makeEditor(() => Promise.reject(httpError(403)), { read })
    await editor.open('a')
    editor.close()
    expect(editor.loadError).toBeNull()
    await editor.open('a')
    expect(editor.loadError).not.toBeNull()
    await editor.open('a')
    expect(editor.loadError).toBeNull()
    expect(await editor.save({ name: 'x' })).toBe(false)
    expect(editor.saveError).not.toBeNull()
    expect(editor.loadError).toBeNull()
  })

  it('maps validations, with the model prefix removed', async () => {
    const { editor, saved } = makeEditor(async () => ({
      result: 'failed',
      validations: { 'thing.name': ['Required.', 'Too short.'] },
    }))
    await editor.open()
    expect(await editor.save({ name: '' })).toBe(false)
    expect(editor.validations).toEqual({ name: 'Required. Too short.' })
    expect(editor.saveError).toBeNull()
    expect(saved).toEqual([])
  })

  it('names the fields that the form lacks in the general error', async () => {
    const { editor } = makeEditor(async () => ({
      result: 'failed',
      validations: { 'thing.name': 'Required.', 'thing.caref': 'In use.', 'other.model': 'Bad.' },
    }))
    await editor.open('a')
    expect(await editor.save({ name: '' })).toBe(false)
    expect(editor.validations).toEqual({ name: 'Required.' })
    expect(rendered(editor.saveError)).toBe(
      'The firewall did not save the route. caref: In use. other.model: Bad.'
    )
  })

  it('shows the messages of a rejected write as they are, beside the field messages', async () => {
    const { editor } = makeEditor(async () => ({
      result: 'failed',
      validations: { 'thing.name': 'Required.' },
      messages: ['Certificate private key missing', 7],
    }))
    await editor.open('a')
    expect(await editor.save({ name: '' })).toBe(false)
    expect(editor.validations).toEqual({ name: 'Required.' })
    expect(rendered(editor.saveError)).toBe(
      'The firewall did not save the route. Certificate private key missing'
    )
  })

  it('shows the message of a read-only field in the general error, not at a field', async () => {
    const { editor } = makeEditor(
      async () => ({ result: 'failed', validations: { 'thing.uid': 'Invalid.' } }),
      { readonly: ['uid'] }
    )
    await editor.open('a')
    expect(await editor.save({ name: 'x', uid: '1' } as Form)).toBe(false)
    expect(editor.validations).toEqual({})
    expect(rendered(editor.saveError)).toContain('uid')
    expect(rendered(editor.saveError)).toContain('Invalid.')
  })

  it('does not let a live check hold Save for a read-only field', async () => {
    const { editor } = makeEditor(async () => ({ result: 'saved' }), {
      readonly: ['uid'],
      verify: async () => ({
        result: 'failed',
        validations: { 'thing.uid': 'Invalid.', 'thing.name': 'Required.' },
      }),
    })
    await editor.open('a')
    const form = { name: '', uid: '1' } as Form
    expect(await editor.verify?.(form)).toEqual({ name: 'Required.' })
  })

  it('finishes a save that is answered when another record is open', async () => {
    const answer = deferred<unknown>()
    const { editor, saved } = makeEditor(() => answer.promise)
    await editor.open('a')
    const save = editor.save({ name: 'x' })
    await editor.open('b')
    answer.resolve({ result: 'saved' })
    expect(await save).toBe(true)
    // Else the list and the pending-changes bar would not know about it.
    expect(saved).toEqual(['saved'])
    expect(emit).toHaveBeenCalledTimes(1)
    expect(editor.detail).toMatchObject({ id: 'b' })
  })

  describe.each<[string, (editor: EditorSlice<Form, Detail>) => unknown]>([
    ['another record is open', (editor) => editor.open('b')],
    ['the drawer is closed', (editor) => editor.close()],
  ])('a save that is answered when %s', (_, leave) => {
    /** Saves, leaves and then gets the answer. */
    async function saveAndLeave(answer: () => unknown) {
      const ready = deferred<void>()
      const { editor } = makeEditor(() => ready.promise.then(answer))
      await editor.open('a')
      const save = editor.save({ name: 'x' })
      await leave(editor)
      ready.resolve()
      expect(await save).toBe(false)
      // Not those of the record that is open now.
      expect(editor).toMatchObject({ validations: {}, saveError: null, saving: false })
    }

    it('notifies a rejection, with the messages of every field', async () => {
      await saveAndLeave(() => ({ result: 'failed', validations: { 'thing.name': 'Required.' } }))
      expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
        severity: 'danger',
        message: rendersAs('The firewall did not save the route. name: Required.'),
      })
    })

    it('notifies a failure', async () => {
      await saveAndLeave(() => {
        throw new Error('down')
      })
      expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
        severity: 'danger',
        message: rendersAs('Could not save the route. The firewall sent an unexpected answer.'),
      })
    })
  })

  it('drops a load that ends when the drawer is closed', async () => {
    const { editor } = makeEditor(async () => ({}))
    const load = editor.open('a')
    editor.close()
    await load
    expect(editor).toMatchObject({ detail: null, loading: false })
  })

  it('applies mapErrors and falls back to a general error', async () => {
    const { editor } = makeEditor(
      async () => ({ result: 'failed', validations: { 'thing.item2': 'bad' } }),
      { mapErrors: (e: Record<string, string>) => ({ name: e.item2 ?? '' }) }
    )
    await editor.open()
    await editor.save({ name: 'x' })
    expect(editor.validations).toEqual({ name: 'bad' })

    const plain = makeEditor(async () => ({ result: 'failed' }))
    await plain.editor.open()
    await plain.editor.save({ name: 'x' })
    expect(rendered(plain.editor.saveError)).toBe('The firewall did not save the route.')
  })

  it('blocks the request when check fails', async () => {
    let posts = 0
    const { editor } = makeEditor(
      async () => {
        posts++
        return { result: 'saved' }
      },
      { check: () => ({ tiers: 'At least one' }) }
    )
    await editor.open()
    expect(await editor.save({ name: 'x' })).toBe(false)
    expect(posts).toBe(0)
    expect(editor.validations).toEqual({ tiers: 'At least one' })
  })

  describe('with fields that do not apply', () => {
    /** A name must not be 'bad'; `skip` leaves the check out, as a `FormValidator`'s does. */
    const check = (form: Form, skip: readonly string[] = []) =>
      form.name === 'bad' && !skip.includes('name') ? { name: 'Not that' } : {}

    async function save(name: string, skip: string[]) {
      const posted: Form[] = []
      const { editor } = makeEditor(
        async (_, form) => {
          posted.push(form)
          return { result: 'saved' }
        },
        { check }
      )
      await editor.open('a')
      const form = { name }
      const saved = await editor.save(form, skip)
      return { saved, posted, form, editor }
    }

    it('sends the loaded value of one that would fail its check', async () => {
      const { saved, posted, form } = await save('bad', ['name'])
      expect(saved).toBe(true)
      expect(posted).toEqual([{ name: 'loaded' }])
      expect(form).toEqual({ name: 'bad' })
    })

    it('sends a valid one as it is', async () => {
      const { posted } = await save('typed', ['name'])
      expect(posted).toEqual([{ name: 'typed' }])
    })

    it('still blocks on one that applies', async () => {
      const { saved, posted, editor } = await save('bad', ['other'])
      expect(saved).toBe(false)
      expect(posted).toEqual([])
      expect(editor.validations).toEqual({ name: 'Not that' })
    })
  })

  it('surfaces a UserException message from a failed save', async () => {
    const { editor } = makeEditor(async () => {
      throw new AxiosError('boom', '500', undefined, undefined, {
        status: 500,
        data: { errorMessage: 'in use' },
      } as AxiosResponse)
    })
    await editor.open()
    expect(await editor.save({ name: 'x' })).toBe(false)
    expect(rendered(editor.saveError)).toBe('in use')
    expect(editor.saving).toBe(false)
  })

  it('does not save without an open record', async () => {
    const { editor } = makeEditor(async () => ({ result: 'saved' }))
    expect(await editor.save({ name: 'x' })).toBe(false)
  })
})

describe('applySlice', () => {
  it('clears pending and runs afterApply on ok', async () => {
    let after = 0
    const apply = applySlice(
      {
        ...labels,
        run: async () => ({ status: 'ok' }),
      },
      {
        afterApply: () => {
          after++
        },
      }
    )
    apply.mark()
    expect(apply.pending).toBe(true)
    await apply.apply()
    expect(apply.pending).toBe(false)
    expect(apply.error).toBeNull()
    expect(after).toBe(1)
    // The system status messages may have changed.
    expect(emit).toHaveBeenCalledExactlyOnceWith('system:changed')
  })

  it('keeps pending when the status is not ok', async () => {
    const apply = applySlice({ ...labels, run: async () => ({ status: 'failed' }) })
    apply.mark()
    await apply.apply()
    expect(apply.pending).toBe(true)
    expect(rendered(apply.error)).toContain('"failed"')
    expect(apply.applying).toBe(false)
  })

  it("adds the firewall's own reason, as it is", async () => {
    const apply = applySlice({
      ...labels,
      run: async () => ({ status: 'failed', status_msg: 'Service "unbound" failed to start.' }),
    })
    await apply.apply()
    expect(rendered(apply.error)).toMatch(/"failed".* Service "unbound" failed to start\.$/)
  })

  it('keeps pending when the request fails', async () => {
    const apply = applySlice({
      ...labels,
      run: async () => {
        throw new Error('down')
      },
    })
    apply.mark()
    await apply.apply()
    expect(apply.pending).toBe(true)
    expect(rendered(apply.error)).toContain('Could not apply the changes.')
  })

  it('keeps pending what is marked while it applies', async () => {
    const held = deferred<unknown>()
    const apply = applySlice({ ...labels, run: () => held.promise })
    apply.mark()
    const applying = apply.apply()
    apply.mark()
    held.resolve({ status: 'ok' })
    await applying
    expect(apply.pending).toBe(true)
    expect(apply.applying).toBe(false)
    expect(apply.error).toBeNull()

    await apply.apply()
    expect(apply.pending).toBe(false)
  })

  it('settles what was marked before a checkpoint', async () => {
    const apply = applySlice({ ...labels, run: async () => ({ status: 'failed' }) })
    apply.mark()
    await apply.apply()
    const settle = apply.checkpoint()
    expect(apply.pending).toBe(true)
    settle()
    expect(apply.pending).toBe(false)
    expect(apply.error).toBeNull()
  })

  it('keeps pending what is marked after a checkpoint', () => {
    const apply = applySlice({ ...labels, run: async () => ({ status: 'ok' }) })
    apply.mark()
    const settle = apply.checkpoint()
    apply.mark()
    settle()
    expect(apply.pending).toBe(true)
  })
})

describe('applySlice changes', () => {
  const saved = { severity: 'success' as const, message: text('Saved lan.') }

  it('lists what was saved, until it is applied', async () => {
    const apply = applySlice({ ...labels, run: async () => ({ status: 'ok' }) })
    apply.mark(saved)
    expect(apply.changes).toEqual([saved])
    await apply.apply()
    expect(apply.changes).toEqual([])
  })

  it('keeps the changes when applying fails', async () => {
    const apply = applySlice({ ...labels, run: async () => ({ status: 'failed' }) })
    apply.mark(saved)
    await apply.apply()
    expect(apply.changes).toEqual([saved])
  })

  it('keeps what is saved while it applies, also the same change again', async () => {
    const run = deferred<unknown>()
    const apply = applySlice({ ...labels, run: () => run.promise })
    apply.mark(saved)
    apply.mark({ ...saved, message: text('Saved wan.') })
    const applying = apply.apply()
    apply.mark({ ...saved })
    run.resolve({ status: 'ok' })
    await applying
    expect(apply.changes).toEqual([saved])
  })

  it('shares what is pending with the slice of the same id', () => {
    const one = applySlice({ ...labels, run: async () => ({ status: 'ok' }) })
    const other = applySlice({ ...labels, run: async () => ({ status: 'ok' }) })
    one.mark(saved)
    expect(other.pending).toBe(true)
    expect(other.changes).toEqual([saved])
  })

  it('runs the afterApply of every slice of the same source, whichever is applied', async () => {
    const source = { ...labels, run: async () => ({ status: 'ok' }) }
    const reloads = [vi.fn(), vi.fn()]
    const [one] = reloads.map((afterApply) => applySlice(source, { afterApply }))
    await one!.apply()
    await one!.apply()
    for (const reload of reloads) expect(reload).toHaveBeenCalledTimes(2)
  })

  it('is remembered after a reload', async () => {
    applySlice({ ...labels, run: async () => ({ status: 'ok' }) }).mark(saved)
    await nextTick()
    setActivePinia(createPinia())
    const apply = applySlice({ ...labels, run: async () => ({ status: 'ok' }) })
    expect(apply.pending).toBe(true)
    expect(apply.changes).toEqual([saved])
  })
})

describe('bulkSelectionSlice', () => {
  const rows = ref([{ id: 'a' }, { id: 'b' }, { id: 'c' }])

  it('selects, selects all and clears', () => {
    rows.value = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    const sel = bulkSelectionSlice(rows, (r) => r.id)
    expect(sel.allSelected).toBe(false)
    expect(sel.someSelected).toBe(false)
    sel.set('a', true)
    sel.set('a', true)
    expect(sel.ids).toEqual(['a'])
    expect(sel.someSelected).toBe(true)
    sel.setAll(true)
    expect(sel.ids).toEqual(['a', 'b', 'c'])
    expect(sel.allSelected).toBe(true)
    expect(sel.someSelected).toBe(false)
    sel.set('b', false)
    expect(sel.rows.map((r) => r.id)).toEqual(['a', 'c'])
    sel.clear()
    expect(sel.ids).toEqual([])
  })

  it('drops ids that leave the visible rows', async () => {
    rows.value = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    const sel = bulkSelectionSlice(
      () => rows.value,
      (r) => r.id
    )
    sel.setAll(true)
    rows.value = [{ id: 'b' }]
    await nextTick()
    expect(sel.ids).toEqual(['b'])
    rows.value = [{ id: 'a' }, { id: 'b' }]
    await nextTick()
    expect(sel.ids).toEqual(['b'])
  })
})

describe('notifyBatch', () => {
  const messages = () => emit.mock.calls.map((call: unknown[]) => call[1])
  const batch = { keys: 'routing.gateways.batch', failed: 0 } as const

  it('names a single record and counts several', () => {
    notifyBatch({ ...batch, verb: 'removed', changed: ['10.0.0.0/24'] })
    notifyBatch({ ...batch, verb: 'disabled', changed: ['a', 'b'] })
    expect(messages()).toEqual([
      { severity: 'success', message: rendersAs('Gateway 10.0.0.0/24 removed.') },
      { severity: 'success', message: rendersAs('2 gateways disabled. Apply to activate.') },
    ])
  })

  it('lists the change in its source and notifies it, with `apply`', () => {
    const apply = applySlice({ ...labels, run: async () => ({ status: 'ok' }) })
    notifyBatch({ ...batch, verb: 'removed', changed: ['a'], apply })
    expect(apply.pending).toBe(true)
    const removed = { severity: 'success', message: rendersAs('Gateway a removed.') }
    expect(apply.changes).toEqual([removed])
    expect(messages()).toEqual([removed])
  })

  it('still warns about a partial failure with `apply`', () => {
    const apply = applySlice({ ...labels, run: async () => ({ status: 'ok' }) })
    notifyBatch({ ...batch, verb: 'removed', changed: ['a'], failed: 1, apply })
    // What changed is pending all the same, without a message of its own.
    expect(apply.pending).toBe(true)
    expect(apply.changes).toEqual([])
    expect(messages()).toEqual([
      { severity: 'warning', message: rendersAs('1 of 2 gateways removed; 1 failed.') },
    ])
  })

  it('warns about a partial failure and is silent about a full one', () => {
    notifyBatch({ ...batch, verb: 'removed', changed: ['a', 'b'], failed: 1 })
    notifyBatch({ ...batch, verb: 'removed', changed: [], failed: 2 })
    expect(messages()).toEqual([
      { severity: 'warning', message: rendersAs('2 of 3 gateways removed; 1 failed.') },
    ])
  })

  it('reports records already in the requested state', () => {
    notifyBatch({ ...batch, verb: 'disabled', changed: [], unchanged: ['a'] })
    notifyBatch({ ...batch, verb: 'enabled', changed: ['c'], unchanged: ['a', 'b'] })
    expect(messages()).toEqual([
      { severity: 'info', message: rendersAs('a was already disabled.') },
      { severity: 'info', message: rendersAs('2 gateways were already enabled.') },
      { severity: 'success', message: rendersAs('Gateway c enabled. Apply to activate.') },
    ])
  })
})
