import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { text } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { rendersAs } from '@/tests/messages'
import { editorSlice, type EditorSlice } from '@/store/slices'
import { useEditorDraft } from '../useEditorDraft'

enableAutoUnmount(afterEach)

interface Form {
  name: string
  host: string
}
interface Detail {
  id: string | null
  form: Form
  seeded?: boolean
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

const record = (id?: string): Detail => ({
  id: id ?? null,
  form: { name: id ? `name of ${id}` : '', host: 'h' },
})

const read = vi.fn<(id?: string) => Promise<Detail>>()
const write = vi.fn<(detail: Detail, form: Form) => Promise<unknown>>()
const onSaved = vi.fn()
/** Answers the import of the page at /lazy, as a slow connection would. */
let loadLazyPage: () => void
let router: Router
let editor: EditorSlice<Form, Detail>
let drawer: ReturnType<typeof useEditorDraft<Form, Detail>>
/** Where a save goes, when not to the list (`next`). */
let next: string | undefined

const page = { template: '<div />' }

beforeEach(async () => {
  read.mockReset().mockImplementation(async (id) => record(id))
  write.mockReset().mockResolvedValue({ result: 'saved' })
  onSaved.mockReset()
  next = undefined
  // The real slice, as a store holds it.
  editor = reactive(
    editorSlice<Form, Detail>({
      errors: { load: text('Load.'), save: text('Save.'), rejected: text('Rejected.') },
      notify: { created: 'common.save', saved: 'common.save' },
      prefix: 'thing',
      read,
      write,
      describe: (form) => form.name,
      onSaved,
    })
  ) as EditorSlice<Form, Detail>

  const Drawer = defineComponent({
    props: { id: { type: String, default: undefined } },
    setup(props) {
      drawer = useEditorDraft({
        editor,
        id: () => props.id,
        closeTo: '/list',
        ...(next !== undefined && { next: () => next! }),
        dependsOn: { name: ['host'] },
      })
      return () => h('p', drawer.draft.value?.name)
    },
  })
  const lazy = deferred<typeof page>()
  loadLazyPage = () => lazy.resolve(page)
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/list', component: page },
      { path: '/list/create', component: Drawer },
      { path: '/list/edit/:id', component: Drawer, props: true },
      { path: '/other', component: page },
      { path: '/lazy', component: () => lazy.promise },
    ],
  })
})

async function go(path: string) {
  await router.push(path)
  await flushPromises()
}

async function openAt(path: string) {
  await router.push(path)
  const wrapper = mount(RouterView, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

const path = () => router.currentRoute.value.fullPath

/** Presses Save; the firewall answers when the returned function is called. */
function saveSlowly() {
  const answer = deferred<unknown>()
  write.mockReturnValueOnce(answer.promise)
  void drawer.save()
  return async (response: unknown = { result: 'saved' }) => {
    answer.resolve(response)
    await flushPromises()
  }
}

describe('useEditorDraft draft', () => {
  it('is a copy of the loaded record', async () => {
    await openAt('/list/edit/a')
    expect(drawer.draft.value).toEqual({ name: 'name of a', host: 'h' })
    drawer.draft.value!.name = 'EDITED'
    expect(editor.detail?.form.name).toBe('name of a')
  })

  it('holds the defaults of a new record', async () => {
    await openAt('/list/create')
    expect(read).toHaveBeenCalledExactlyOnceWith(undefined)
    expect(drawer.draft.value).toEqual({ name: '', host: 'h' })
  })

  it('stays empty when the record cannot be loaded', async () => {
    read.mockRejectedValue(new Error('down'))
    await openAt('/list/edit/a')
    expect(drawer.draft.value).toBeNull()
    expect(editor.loadError).not.toBeNull()
  })

  it('follows the id', async () => {
    await openAt('/list/edit/a')
    drawer.draft.value!.name = 'EDITED'
    await go('/list/edit/b')
    expect(drawer.draft.value?.name).toBe('name of b')
  })

  it('keeps the edits in B when the late load of A ends', async () => {
    const slow = deferred<Detail>()
    read.mockReturnValueOnce(slow.promise)
    await openAt('/list/edit/a')
    await go('/list/edit/b')
    drawer.draft.value!.name = 'EDITED'
    slow.resolve(record('a'))
    await flushPromises()
    expect(drawer.draft.value?.name).toBe('EDITED')
  })

  it('keeps the edits in B when the late load of A fails', async () => {
    const slow = deferred<Detail>()
    read.mockReturnValueOnce(slow.promise.then(() => Promise.reject(new Error('down'))))
    await openAt('/list/edit/a')
    await go('/list/edit/b')
    drawer.draft.value!.name = 'EDITED'
    slow.resolve(record('a'))
    await flushPromises()
    expect(drawer.draft.value?.name).toBe('EDITED')
    expect(editor.loadError).toBeNull()
  })
})

describe('useEditorDraft messages on load', () => {
  const missing = { name: 'A name is required.' }
  beforeEach(() => {
    read.mockImplementation(async (id) => ({ id: id ?? null, form: { name: '', host: 'h' } }))
    editor.verify = async () => missing
  })

  it('shows at once why the firewall refuses an existing record as it is stored', async () => {
    await openAt('/list/edit/a')
    expect(drawer.invalid.value).toBe(true)
    expect(drawer.required.value).toEqual(['name'])
    expect(drawer.errors.value).toEqual(missing)
  })

  it('only marks the empty required fields of a new record', async () => {
    await openAt('/list/create')
    expect(drawer.invalid.value).toBe(true)
    expect(drawer.required.value).toEqual(['name'])
    expect(drawer.errors.value).toEqual({})
  })
})

describe('useEditorDraft dirty', () => {
  it('is false until loaded, true while a value differs, false once it is changed back', async () => {
    const slow = deferred<Detail>()
    read.mockReturnValueOnce(slow.promise)
    await openAt('/list/edit/a')
    expect(drawer.dirty.value).toBe(false)
    slow.resolve(record('a'))
    await flushPromises()
    expect(drawer.dirty.value).toBe(false)
    drawer.draft.value!.name = 'EDITED'
    expect(drawer.dirty.value).toBe(true)
    drawer.draft.value!.name = 'name of a'
    expect(drawer.dirty.value).toBe(false)
  })

  it('is false when the record cannot be loaded', async () => {
    read.mockRejectedValue(new Error('down'))
    await openAt('/list/edit/a')
    expect(drawer.dirty.value).toBe(false)
  })

  it('stays true after a rejected save', async () => {
    write.mockResolvedValue({ result: 'failed', validations: { 'thing.name': 'Bad name.' } })
    await openAt('/list/edit/a')
    drawer.draft.value!.name = 'EDITED'
    await drawer.save()
    expect(drawer.dirty.value).toBe(true)
  })

  it('starts at false for another record in the same drawer', async () => {
    await openAt('/list/edit/a')
    drawer.draft.value!.name = 'EDITED'
    const slow = deferred<Detail>()
    read.mockReturnValueOnce(slow.promise)
    await go('/list/edit/b')
    expect(drawer.dirty.value).toBe(false)
    slow.resolve(record('b'))
    await flushPromises()
    expect(drawer.dirty.value).toBe(false)
    // Compared with B, not with A.
    drawer.draft.value!.name = 'name of a'
    expect(drawer.dirty.value).toBe(true)
  })
})

describe('useEditorDraft save', () => {
  it('saves the draft and closes the drawer', async () => {
    await openAt('/list/edit/a')
    drawer.draft.value!.name = 'EDITED'
    await drawer.save()
    await flushPromises()
    expect(write.mock.calls[0]?.[1]).toEqual({ name: 'EDITED', host: 'h' })
    expect(path()).toBe('/list')
  })

  it('goes where `next` says after a save, e.g. to the new record', async () => {
    next = '/list/edit/new-id'
    await openAt('/list/create')
    drawer.draft.value!.name = 'new'
    await drawer.save()
    await flushPromises()
    expect(path()).toBe('/list/edit/new-id')
  })

  it('stays open when rejected, with messages that hide as their fields are edited', async () => {
    write.mockResolvedValue({
      result: 'failed',
      validations: { 'thing.name': 'Bad name.', 'thing.host': 'Bad host.' },
    })
    await openAt('/list/edit/a')
    await drawer.save()
    expect(path()).toBe('/list/edit/a')
    expect(drawer.errors.value).toEqual({ name: 'Bad name.', host: 'Bad host.' })
    // `name` depends on `host`.
    drawer.draft.value!.host = 'x'
    expect(drawer.errors.value).toEqual({})
  })

  it('does nothing while the record loads, or while a save runs', async () => {
    const slow = deferred<Detail>()
    read.mockReturnValueOnce(slow.promise)
    await openAt('/list/edit/a')
    await drawer.save()
    expect(write).not.toHaveBeenCalled()
    slow.resolve(record('a'))
    await flushPromises()

    const answer = saveSlowly()
    await drawer.save()
    expect(write).toHaveBeenCalledTimes(1)
    await answer()
  })

  it('leaves the user where they went during the save', async () => {
    await openAt('/list/edit/a')
    const answer = saveSlowly()
    await go('/other')
    await answer()
    expect(path()).toBe('/other')
  })

  it('notifies a save that fails after the user has left', async () => {
    const emit = vi.spyOn(bus, 'emit')
    onTestFinished(() => emit.mockRestore())
    await openAt('/list/edit/a')
    const answer = saveSlowly()
    await go('/other')
    await answer({ result: 'failed', validations: { 'thing.name': 'Bad name.' } })
    expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
      severity: 'danger',
      message: rendersAs('Rejected. name: Bad name.'),
    })
  })

  it('does not cancel a navigation whose page is still being fetched', async () => {
    await openAt('/list/edit/a')
    const answer = saveSlowly()
    void router.push('/lazy')
    await flushPromises()
    await answer()
    loadLazyPage()
    await flushPromises()
    expect(path()).toBe('/lazy')
  })

  it('leaves B open, with its edits, when the save of A ends', async () => {
    await openAt('/list/edit/a')
    const answer = saveSlowly()
    await go('/list/edit/b')
    drawer.draft.value!.name = 'EDITED'
    await answer()
    expect(path()).toBe('/list/edit/b')
    expect(drawer.draft.value?.name).toBe('EDITED')
    // A was saved all the same: the store must reload its list and mark it pending.
    expect(onSaved).toHaveBeenCalledTimes(1)
  })

  it('leaves A open when it was left and opened again during its save', async () => {
    await openAt('/list/edit/a')
    const answer = saveSlowly()
    await go('/list')
    await go('/list/edit/a')
    drawer.draft.value!.name = 'EDITED'
    await answer()
    expect(path()).toBe('/list/edit/a')
    expect(drawer.draft.value?.name).toBe('EDITED')
  })

  it('does not show the messages for A in B', async () => {
    await openAt('/list/edit/a')
    const answer = saveSlowly()
    await go('/list/edit/b')
    await answer({ result: 'failed', validations: { 'thing.name': 'Bad name.' } })
    expect(drawer.errors.value).toEqual({})
    expect(editor.saveError).toBeNull()
  })

  it('still closes after a jump within the page, such as the skip link', async () => {
    await openAt('/list/edit/a')
    const answer = saveSlowly()
    await go('/list/edit/a#main-content')
    await answer()
    expect(path()).toBe('/list')
  })
})

describe('useEditorDraft closeAfter', () => {
  it('closes the drawer once the action succeeds', async () => {
    await openAt('/list/edit/a')
    await drawer.closeAfter(async () => false)
    expect(path()).toBe('/list/edit/a')
    await drawer.closeAfter(async () => true)
    expect(path()).toBe('/list')
  })

  it('leaves the user where they went during the action', async () => {
    await openAt('/list/edit/a')
    const removed = deferred<boolean>()
    void drawer.closeAfter(() => removed.promise)
    await go('/list/edit/b')
    removed.resolve(true)
    await flushPromises()
    expect(path()).toBe('/list/edit/b')
  })
})

describe('useEditorDraft drawer', () => {
  it('gives the drawer its props, Save not disabled for a valid draft', async () => {
    await openAt('/list/edit/a')
    expect(drawer.drawer('thing-form')).toMatchObject({
      closeTo: '/list',
      formId: 'thing-form',
      editor,
      save: { clean: true, verifying: false, invalid: false },
      ready: true,
    })
  })

  it('is not ready before the draft is there', async () => {
    const slow = deferred<Detail>()
    read.mockReturnValueOnce(slow.promise)
    await openAt('/list/edit/a')
    expect(drawer.drawer('thing-form').ready).toBe(false)
    slow.resolve(record('a'))
    await flushPromises()
    expect(drawer.drawer('thing-form').ready).toBe(true)
  })

  it('saves on submit', async () => {
    await openAt('/list/edit/a')
    drawer.draft.value!.name = 'EDITED'
    drawer.drawer('thing-form').onSubmit()
    await flushPromises()
    expect(write).toHaveBeenCalledTimes(1)
    expect(path()).toBe('/list')
  })
  it.each([
    ['a new record', '/list/create'],
    ['an existing record', '/list/edit/a'],
  ])('is clean until %s is edited, and once the edit is undone', async (_, at) => {
    await openAt(at)
    const { name } = drawer.draft.value!
    const isClean = () => drawer.drawer('thing-form').save.clean
    expect(isClean()).toBe(true)
    drawer.draft.value!.name = 'EDITED'
    expect(isClean()).toBe(false)
    drawer.draft.value!.name = name
    expect(isClean()).toBe(true)
  })

  it('is not clean for a new record that opened with values of its context, and saves it', async () => {
    read.mockImplementation(async (id) => ({ ...record(id), seeded: true }))
    await openAt('/list/create')
    expect(drawer.dirty.value).toBe(false)
    expect(drawer.drawer('thing-form').save.clean).toBe(false)
    drawer.drawer('thing-form').onSubmit()
    await flushPromises()
    expect(write).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['a new record', '/list/create'],
    ['an existing record', '/list/edit/a'],
  ])(
    'verifies from an edit of %s until the firewall answers, and saves only then',
    async (_, at) => {
      const verify = vi.fn<NonNullable<typeof editor.verify>>().mockResolvedValue(null)
      editor.verify = verify
      await openAt(at)
      const binding = () => drawer.drawer('thing-form')
      // The check on load has its answer.
      expect(binding().save.verifying).toBe(false)

      const answer = deferred<null>()
      verify.mockReturnValueOnce(answer.promise)
      drawer.draft.value!.name = 'EDITED'
      await flushPromises()
      expect(binding().save).toEqual({ clean: false, verifying: true, invalid: false })
      await vi.waitFor(() => expect(verify).toHaveBeenCalledTimes(2))
      expect(binding().save.verifying).toBe(true)
      binding().onSubmit()
      await flushPromises()
      expect(write).not.toHaveBeenCalled()

      answer.resolve(null)
      await flushPromises()
      expect(binding().save).toEqual({ clean: false, verifying: false, invalid: false })
      binding().onSubmit()
      await flushPromises()
      expect(write).toHaveBeenCalledTimes(1)
    }
  )
})
