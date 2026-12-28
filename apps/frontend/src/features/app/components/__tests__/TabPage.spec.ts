import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, shallowRef, type Component } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { text } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { registerActionFailures } from '@/features/app/actionFailures'
import { httpError } from '@/tests/apiErrors'
import { applySlice, listSlice, settingsFormSlice, type SaveOutcome } from '@/store/slices'
import TextField from '@/features/app/components/form/TextField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import TabPage from '../TabPage.vue'
import PageFrame from '../PageFrame.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ReconfigureOrchestrator from '@/features/app/reconfigure/ReconfigureOrchestrator.vue'
import { INVALID_HINT, isHeld, saveButton, saveHint } from '@/tests/saveButton'

enableAutoUnmount(afterEach)

let router: Router
/** The tab the frame shows: the route's component. */
const tab = shallowRef<Component>()
const toasts: unknown[] = []
const onNotify = (notification: unknown) => void toasts.push(notification)

beforeEach(async () => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/:p(.*)*',
        meta: { page: 'settings/logging' },
        component: { setup: () => () => tab.value && h(tab.value) },
      },
    ],
  })
  await router.push('/settings/logging/local')
  toasts.length = 0
  bus.on('notify', onNotify)
})
afterEach(() => bus.off('notify', onNotify))

interface LogForm {
  files: string
  levels: string[]
}

/** Records what is scrolled into view during the test; jsdom has no scrollIntoView. */
function recordScrolling() {
  const scrolledTo: Element[] = []
  Element.prototype.scrollIntoView = function () {
    scrolledTo.push(this)
  }
  onTestFinished(() => void Reflect.deleteProperty(Element.prototype, 'scrollIntoView'))
  return scrolledTo
}

/** A promise settled by the test. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => ([resolve, reject] = [res, rej]))
  return { promise, resolve, reject }
}

const read = vi.fn<() => Promise<{ form: LogForm; options: { levels: string[] } }>>()
const write = vi.fn<(form: LogForm) => Promise<SaveOutcome>>()
const reconfigure = vi.fn<() => Promise<unknown>>()
beforeEach(() => {
  read.mockReset().mockImplementation(async () => ({
    form: { files: '31', levels: [] },
    options: { levels: ['debug', 'info'] },
  }))
  write.mockReset().mockResolvedValue({ saved: true })
  reconfigure.mockReset().mockResolvedValue({ status: 'ok' })
})

/** The real slice, as a store holds it: the page's contract is with it. */
const newSlice = (verify?: (form: LogForm) => Promise<unknown>) =>
  reactive(
    settingsFormSlice<LogForm, { levels: string[] }>({
      errors: {
        load: text('Could not load the settings.'),
        save: text('Could not save the settings.'),
        rejected: text('The settings were not saved.'),
      },
      saved: 'common.save',
      id: 'test',
      read,
      write,
      reconfigure,
      verify,
      prefix: 'general',
    })
  )

const labels: Record<string, string> = { files: 'Preserved files', levels: 'Levels' }

const components = {
  TabPage,
  SectionCard,
  // A generic component is not assignable to Component.
  SettingsForm: SettingsForm as unknown as Component,
  TextField,
  MultiSelectField: MultiSelectField as Component,
  ConfirmingButton,
}

/** The frame of the page, as a feature's frame (e.g. `SettingsFrame`) gives it. */
const frame = {
  title: 'Logging',
  views: 'Logging views',
  tabs: [
    { label: 'Local', to: '/settings/logging/local' },
    { label: 'Remote', to: '/settings/logging/remote' },
  ],
}

/** The tab, in its page's frame, as the router shows it. */
function mountTemplate(template: string, bindings: Record<string, unknown> = {}) {
  tab.value = defineComponent({ components, setup: () => bindings, template })
  return mount(
    defineComponent({
      // The app shell's orchestrator, which the frame's button reads.
      setup: () => () => h(ReconfigureOrchestrator, null, () => h(PageFrame, frame)),
    }),
    {
      attachTo: document.body,
      // The alerts open in their transitions.
      global: { plugins: [router], stubs: { transition: false, PendingChangesButton: false } },
    }
  )
}

async function mountForm(slice = newSlice()) {
  const wrapper = mountTemplate(
    `<TabPage>
      <SettingsForm :form="slice" id-prefix="log" :field-label="label">
        <template #default="{ form, options, errors }">
          <SectionCard title="Local">
            <MultiSelectField id="log-levels" v-model="form.levels" label="Levels" help="Which."
              :options="options.levels.map((value) => ({ value, label: value }))" :error="errors.levels" />
            <TextField id="log-files" v-model="form.files" label="Preserved files" :error="errors.files" />
          </SectionCard>
        </template>
      </SettingsForm>
    </TabPage>`,
    { slice, label: (field: string) => labels[field] ?? field }
  )
  await flushPromises()
  return { wrapper, slice }
}

async function mountLoaded() {
  const slice = newSlice()
  await slice.load()
  return mountForm(slice)
}

const all = (selector: string) => [...document.body.querySelectorAll<HTMLElement>(selector)]
const button = (label: string) => all('button').find((b) => b.textContent?.trim() === label)
/** Whatever its text says: with a hint, that is in it too. */
const save = () => all('.v-btn').find((b) => b.getAttribute('type') === 'submit') ?? button('Save')!
const input = () => document.getElementById('log-files') as HTMLInputElement
const shownAlerts = () => all('.v-alert[role=alert]')
const alertText = () =>
  shownAlerts()
    .map((a) => a.textContent)
    .join(' ')
const link = (label: string) =>
  shownAlerts()
    .flatMap((a) => [...a.querySelectorAll('a')])
    .find((a) => a.textContent?.trim() === label)!
const inert = () => input().closest('[inert]') !== null
const statusText = () =>
  all('[role=status]')
    .map((e) => e.textContent?.trim())
    .filter(Boolean)
const notApplied = 'The settings are saved, but not active yet.'

/** Types a number of files: Save has nothing to save without an edit. */
async function edit(files = '12') {
  input().value = files
  input().dispatchEvent(new Event('input'))
  await flushPromises()
}

async function mountEdited() {
  const mounted = await mountLoaded()
  await edit()
  return mounted
}

async function submit() {
  save().click()
  await flushPromises()
}

describe('TabPage frame', () => {
  it("shows the page's title and tabs around the tab", () => {
    mountTemplate(`<TabPage><p id="content">Rows</p></TabPage>`)
    expect(all('h1').map((h) => h.textContent?.trim())).toEqual(['Logging'])
    const nav = all('nav')[0]!
    expect(nav.getAttribute('aria-label')).toBe('Logging views')
    expect(nav.querySelector('[aria-current=page]')?.textContent?.trim()).toBe('Local')
    expect(document.getElementById('content')).not.toBeNull()
  })

  it('has no form, no Save, no notice and no actions by default', () => {
    const wrapper = mountTemplate(`<TabPage>Rows</TabPage>`)
    expect(wrapper.find('form, button, .v-alert').exists()).toBe(false)
  })
})

describe('TabPage list and apply', () => {
  const template = `<TabPage :apply="apply">Rows</TabPage>`
  const newApply = (run: () => Promise<unknown>) =>
    applySlice({ applied: 'common.apply', id: 'apply:syslog', run })

  it.each([
    [403, 'The API key lacks the privilege for this action.'],
    [500, 'The firewall reported an error (HTTP 500).'],
  ])('says why its source did not load in place of the content (%i)', async (status, why) => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce([{ id: 'a' }])
      .mockRejectedValueOnce(httpError(status))
      .mockResolvedValue([{ id: 'b' }])
    const list = listSlice({ loadFailed: text('Could not load the rows.'), fetch })
    await list.load()
    const wrapper = mountTemplate(
      `<TabPage :error="list.error"><p id="rows">{{ list.rows.length }} rows</p></TabPage>`,
      { list }
    )
    expect(wrapper.get('#rows').isVisible()).toBe(true)
    await list.load()
    await flushPromises()
    expect(alertText()).toContain(`Could not load the rows. ${why}`)
    expect(wrapper.get('#rows').isVisible()).toBe(false)
    expect(button('Retry')).toBeUndefined()
    expect(toasts).toEqual([])
    await list.load()
    await flushPromises()
    expect(shownAlerts()).toEqual([])
    expect(wrapper.get('#rows').isVisible()).toBe(true)
  })

  it('shows the pending changes and applies them', async () => {
    const run = vi.fn().mockResolvedValue({ status: 'ok' })
    const apply = newApply(run)
    mountTemplate(template, { apply })
    expect(button('Apply changes')).toBeUndefined()
    apply.mark()
    await flushPromises()
    button('Apply changes')!.click()
    await flushPromises()
    expect(run).toHaveBeenCalledOnce()
    expect(button('Apply changes')).toBeUndefined()
  })

  it.each([
    ['fails', 'failed', () => button('Apply changes')],
    // The button stays, as "Applied", for the outcome.
    ['succeeds', 'ok', () => button('Applied')],
  ])('does not lose the focus when applying %s', async (_, status, focused) => {
    const running = deferred<unknown>()
    const apply = newApply(() => running.promise)
    apply.mark()
    mountTemplate(template, { apply })
    await flushPromises() // The frame's button shows what the tab offers.
    button('Apply changes')!.focus()
    button('Apply changes')!.click()
    await flushPromises()
    button('Apply changes')!.blur() // What a browser does to a focused button that is disabled.
    running.resolve({ status })
    await flushPromises()
    expect(document.activeElement).toBe(focused())
  })

  it('shows why applying failed with the pending-changes button, not in a toast', async () => {
    const apply = newApply(() => Promise.resolve({ status: 'failed' }))
    apply.mark()
    mountTemplate(template, { apply })
    await flushPromises() // The frame's button shows what the tab offers.
    button('Apply changes')!.click()
    await flushPromises()
    expect(toasts).toEqual([])
    // Said by the pending-changes button.
    expect(document.body.textContent).toContain('failed')
    expect(shownAlerts()).toEqual([])
  })
})

describe('TabPage focus', () => {
  async function mountPending() {
    const running = deferred<unknown>()
    const apply = applySlice({
      applied: 'common.apply',
      id: 'apply:syslog',
      run: () => running.promise,
    })
    apply.mark()
    mountTemplate(`<TabPage :apply="apply">Rows</TabPage>`, { apply })
    await flushPromises() // The frame's button shows what the tab offers.
    return running
  }

  it('is not taken back when the user clicks elsewhere meanwhile', async () => {
    const running = await mountPending()
    button('Apply changes')!.focus()
    button('Apply changes')!.click()
    await flushPromises()
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    button('Apply changes')!.blur()
    running.resolve({ status: 'ok' })
    await flushPromises()
    expect(document.activeElement).toBe(document.body)
  })

  it('is not moved when nothing had it', async () => {
    const running = await mountPending()
    button('Apply changes')!.click()
    running.resolve({ status: 'ok' })
    await flushPromises()
    expect(document.activeElement).toBe(document.body)
  })
})

describe('TabPage static tab', () => {
  const mountStatic = (attrs: string) =>
    mountTemplate(`
      <TabPage no-api ${attrs}>
        <SectionCard title="System"><TextField id="log-files" label="Files" model-value="" /></SectionCard>
        <SectionCard title="Wizard"><template #actions><ConfirmingButton>Run</ConfirmingButton></template></SectionCard>
      </TabPage>`)

  it('says once that there is no API and disables every control', () => {
    mountStatic('save')
    const notices = all('.v-alert').filter((a) => a.textContent?.includes('OPNsense has no API'))
    expect(notices).toHaveLength(1)
    const id = notices[0]!.id
    for (const card of all('fieldset')) expect(card.getAttribute('aria-describedby')).toBe(id)
    const controls = all('input, button')
    expect(controls).toHaveLength(3)
    for (const control of controls) expect(control.matches(':disabled')).toBe(true)
    expect(save().getAttribute('aria-describedby')).toBe(id)
  })

  it('has Save only if asked', () => {
    mountStatic('')
    expect(save()).toBeUndefined()
  })
})

describe('TabPage with samples', () => {
  it('says so, and lets the form be tried but not saved', async () => {
    const form = newSlice()
    await form.load()
    mountTemplate(
      `
      <TabPage sample>
        <SettingsForm :form="form" id-prefix="log" :field-label="String">
          <template #default="{ form: values }">
            <SectionCard title="Local"><TextField id="log-files" label="Files" v-model="values.files" /></SectionCard>
          </template>
        </SettingsForm>
      </TabPage>`,
      { form }
    )
    await flushPromises()
    expect(document.body.textContent).toContain('Sample data.')
    expect(input().matches(':disabled')).toBe(false)
    expect(isHeld()).toBe(true)
    await edit()
    expect(isHeld()).toBe(true)
    expect(saveHint()).toBe('Sample data cannot be saved.')
    save().click()
    // Enter in a field.
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(write).not.toHaveBeenCalled()
  })
})

describe('TabPage form tab', () => {
  it('waits for the load: no fields, no Save', async () => {
    const loading = deferred<{ form: LogForm; options: { levels: string[] } }>()
    read.mockReturnValueOnce(loading.promise)
    const slice = newSlice()
    void slice.load()
    await mountForm(slice)
    expect(input()).toBeNull()
    expect(isHeld()).toBe(true)
    expect(statusText()).toContain('Loading…')
    loading.resolve({ form: { files: '7', levels: [] }, options: { levels: [] } })
    await flushPromises()
    expect(input().value).toBe('7')
    expect(inert()).toBe(false)
    expect(saveHint()).toBe('')
    expect(statusText()).toEqual([])
    // Loaded, there is nothing to save yet.
    expect(save().getAttribute('aria-disabled')).toBe('true')
    await edit()
    expect(save().hasAttribute('aria-disabled')).toBe(false)
  })

  it('blocks the form and Save during a reload', async () => {
    const { slice } = await mountEdited()
    read.mockReturnValueOnce(new Promise(() => {}))
    void slice.load()
    await flushPromises()
    expect(inert()).toBe(true)
    await submit()
    expect(write).not.toHaveBeenCalled()
  })

  it('says why the form did not load in place of it, also of one loaded before', async () => {
    const { wrapper, slice } = await mountEdited()
    read.mockRejectedValueOnce(new Error('boom'))
    await slice.load()
    await flushPromises()
    expect(toasts).toEqual([])
    expect(alertText()).toContain('Could not load the settings.')
    expect(wrapper.get('#log-files').isVisible()).toBe(false)
    expect(wrapper.get('button[type=submit]').isVisible()).toBe(false)
    await slice.load()
    await flushPromises()
    expect(shownAlerts()).toEqual([])
    expect(wrapper.get('#log-files').isVisible()).toBe(true)
  })

  it('saves the edited values', async () => {
    const { wrapper } = await mountLoaded()
    await wrapper.get('#log-files').setValue('12')
    await wrapper.get('input[type=checkbox]').setValue(true)
    expect(save().getAttribute('type')).toBe('submit')
    await submit()
    expect(write).toHaveBeenCalledExactlyOnceWith({ files: '12', levels: ['debug'] })
    expect(shownAlerts()).toEqual([])
    expect(wrapper.text()).not.toContain(notApplied)
  })

  it('blocks the form while saving, and keeps the focus on Save', async () => {
    const writing = deferred<SaveOutcome>()
    write.mockReturnValueOnce(writing.promise)
    await mountEdited()
    save().focus()
    await submit()
    expect(inert()).toBe(true)
    expect(statusText()).toContain('Saving…')
    expect(save().getAttribute('aria-disabled')).toBe('true')
    expect(save().matches(':disabled')).toBe(false)
    expect(document.activeElement).toBe(save())
    await submit()
    expect(write).toHaveBeenCalledOnce()
    writing.resolve({ saved: true })
    await flushPromises()
    expect(inert()).toBe(false)
    // Clean again: not natively disabled, which would lose the focus.
    expect(save().getAttribute('aria-disabled')).toBe('true')
    expect(save().matches(':disabled')).toBe(false)
    expect(document.activeElement).toBe(save())
    expect(statusText()).toEqual([])
  })

  it('returns the focus to the field in which Enter was pressed', async () => {
    const writing = deferred<SaveOutcome>()
    write.mockReturnValueOnce(writing.promise)
    const { wrapper } = await mountEdited()
    input().focus()
    await wrapper.get('form').trigger('submit')
    input().blur() // What a browser does to a focused element that becomes inert.
    writing.resolve({ saved: true })
    await flushPromises()
    expect(document.activeElement).toBe(input())
  })

  it('leaves the focus where the user moved it during the save', async () => {
    const writing = deferred<SaveOutcome>()
    write.mockReturnValueOnce(writing.promise)
    const { wrapper } = await mountEdited()
    input().focus()
    await wrapper.get('form').trigger('submit')
    all('nav a')[1]!.focus()
    writing.resolve({ saved: true })
    await flushPromises()
    expect(document.activeElement).toBe(all('nav a')[1])
  })
})

describe('TabPage error summary', () => {
  const reject = (validations: Record<string, string>, messages?: string[]) =>
    write.mockResolvedValueOnce({ saved: false, validations, ...(messages ? { messages } : {}) })

  it('announces the rejected fields and links to them', async () => {
    reject({ levels: 'Pick one.', files: 'Too many.' })
    await mountEdited()
    await submit()
    await vi.waitFor(() => expect(shownAlerts()).toHaveLength(1))
    expect(alertText()).toContain('Some fields need to be corrected')
    expect(alertText()).toContain('Too many.')
    expect(input().getAttribute('aria-invalid')).toBe('true')
    link('Preserved files').click()
    expect(document.activeElement).toBe(input())
  })

  it('links to the first checkbox of a multiple choice, not to its help', async () => {
    reject({ levels: 'Pick one.' })
    await mountEdited()
    await submit()
    await vi.waitFor(() => expect(shownAlerts()).toHaveLength(1))
    link('Levels').click()
    expect(document.activeElement).toBe(all('#log-levels input[type=checkbox]')[0])
  })

  it('drops a field from the summary when it is edited', async () => {
    reject({ levels: 'Pick one.', files: 'Too many.' })
    const { wrapper } = await mountEdited()
    await submit()
    await vi.waitFor(() => expect(shownAlerts()).toHaveLength(1))
    await wrapper.get('input[type=checkbox]').setValue(true)
    expect(link('Levels')).toBeUndefined()
    await wrapper.get('#log-files').setValue('3')
    await vi.waitFor(() => expect(shownAlerts()).toEqual([]))
  })

  it('shows a general error verbatim, next to the rejected fields', async () => {
    reject({ files: 'Too many.' }, ['Disk <b>full</b>'])
    await mountEdited()
    await submit()
    await vi.waitFor(() => expect(shownAlerts()).toHaveLength(1))
    expect(alertText()).toContain('The settings were not saved. Disk <b>full</b>')
    expect(alertText()).not.toContain('Some fields need to be corrected')
    expect(link('Preserved files')).toBeDefined()
  })

  it('scrolls to the messages, but not after a successful save', async () => {
    const scrolledTo = recordScrolling()
    await mountEdited()
    await submit()
    expect(scrolledTo).toEqual([])
    reject({ files: 'Too many.' })
    await edit('99')
    await submit()
    await vi.waitFor(() => expect(scrolledTo).toHaveLength(1))
    expect(scrolledTo[0]!.contains(save())).toBe(true)
    expect(scrolledTo[0]!.contains(link('Preserved files'))).toBe(true)
  })

  // Hiding it must not announce something else.
  it('keeps no other message in the alert while the next save runs', async () => {
    reject({}, ['Not now'])
    await mountEdited()
    await submit()
    await vi.waitFor(() => expect(alertText()).toContain('Not now'))
    write.mockReturnValueOnce(new Promise(() => {}))
    await submit()
    expect(all('form .v-alert')).toEqual([])
  })

  it.each([
    ['rejected fields', { saved: false, validations: { files: 'Too many.' } }],
    ['a general error', { saved: false, messages: ['Disk full'] }],
  ])('does not replay %s when the tab is opened again', async (_, outcome) => {
    write.mockResolvedValueOnce(outcome)
    const { wrapper, slice } = await mountEdited()
    await submit()
    await vi.waitFor(() => expect(shownAlerts()).toHaveLength(1))
    wrapper.unmount()

    const scrolledTo = recordScrolling()
    const loading = deferred<never>()
    read.mockReturnValueOnce(loading.promise)
    void slice.load()
    await mountForm(slice)
    // Nothing may show itself, or scroll, some ticks after the mount.
    await new Promise((resolve) => setTimeout(resolve, 50))
    const expectNoErrors = () => {
      expect(all('form .v-alert')).toEqual([])
      expect(shownAlerts()).toEqual([])
      expect(input().getAttribute('aria-invalid')).not.toBe('true')
    }
    expectNoErrors()
    loading.reject(new Error('boom'))
    await flushPromises()
    // Only that it did not load.
    expect(alertText().trim()).toMatch(/^Could not load the settings\./)
    expect(shownAlerts()).toHaveLength(1)
    expect(scrolledTo).toEqual([])
    await slice.load()
    await flushPromises()
    expectNoErrors()
    await edit()

    reject({ files: 'Too many.' })
    await submit()
    await vi.waitFor(() => expect(link('Preserved files')).toBeDefined())
  })

  it('shows the outcome of a save that was running when the tab was opened again', async () => {
    const writing = deferred<SaveOutcome>()
    write.mockReturnValueOnce(writing.promise)
    const { wrapper, slice } = await mountEdited()
    await submit()
    wrapper.unmount()
    await mountForm(slice)
    writing.resolve({ saved: false, validations: { files: 'Too many.' } })
    await vi.waitFor(() => expect(link('Preserved files')).toBeDefined())
  })

  it('shows a failed request', async () => {
    write.mockRejectedValueOnce(new Error('boom'))
    await mountEdited()
    await submit()
    await vi.waitFor(() => expect(alertText()).toContain('Could not save the settings.'))
    await submit()
    await vi.waitFor(() => expect(shownAlerts()).toEqual([]))
  })
})

describe('TabPage saved but not applied', () => {
  async function mountNotApplied() {
    reconfigure.mockResolvedValueOnce({ status: 'failed' })
    const mounted = await mountEdited()
    save().focus()
    await submit()
    return mounted
  }

  it('says that the settings are saved but not active, not that saving failed', async () => {
    const { wrapper } = await mountNotApplied()
    expect(wrapper.text()).toContain(notApplied)
    expect(wrapper.find('.v-alert.text-error').exists()).toBe(false)
    expect(document.activeElement).toBe(save())
  })

  it('announces it in a live region that was there before, and sends no toast', async () => {
    onTestFinished(registerActionFailures())
    reconfigure.mockResolvedValueOnce({ status: 'failed' })
    await mountEdited()
    const region = all('[role=alert]').find((r) => r.textContent === '')
    expect(region).toBeDefined()
    save().focus()
    await submit()
    expect(region!.textContent).toContain(notApplied)
    expect(region!.textContent).toContain('Apply again')
    expect(toasts).toEqual([])
  })

  it('is a toast when the apply fails after the form is gone', async () => {
    onTestFinished(registerActionFailures())
    const applying = deferred<unknown>()
    reconfigure.mockReturnValueOnce(applying.promise)
    const { wrapper } = await mountEdited()
    await submit()
    wrapper.unmount()
    applying.resolve({ status: 'failed' })
    await flushPromises()
    expect(toasts).toEqual([expect.objectContaining({ severity: 'danger' })])
  })

  it('applies again without saving, then puts the focus on Save', async () => {
    const { wrapper } = await mountNotApplied()
    // Edited, or Save would only wait for an edit.
    await edit('13')
    const applying = deferred<unknown>()
    reconfigure.mockReturnValueOnce(applying.promise)
    const again = button('Apply again')!
    again.focus()
    again.click()
    await flushPromises()
    expect(document.activeElement).toBe(again)
    expect(again.hasAttribute('disabled')).toBe(true)
    expect(save().getAttribute('aria-disabled')).toBe('true')
    await submit()
    expect(write).toHaveBeenCalledOnce()
    expect(inert()).toBe(false)
    applying.resolve({ status: 'ok' })
    await flushPromises()
    expect(wrapper.text()).not.toContain(notApplied)
    expect(document.activeElement).toBe(save())
  })

  it('can still be applied when the form does not load again', async () => {
    const { slice } = await mountNotApplied()
    read.mockRejectedValueOnce(new Error('boom'))
    await slice.load()
    await flushPromises()
    expect(alertText()).toContain('Could not load the settings.')
    expect(input().closest('[style*="display: none"]')).not.toBeNull()
    expect(save().closest('[style*="display: none"]')).not.toBeNull()
    // Save had it.
    const noticeOfLoad = document.activeElement!
    expect(noticeOfLoad.textContent).toContain('Could not load the settings.')
    const again = button('Apply again')!
    expect(again.closest('[style*="display: none"]')).toBeNull()
    again.focus()
    again.click()
    await flushPromises()
    expect(reconfigure).toHaveBeenCalledTimes(2)
    expect(button('Apply again')).toBeUndefined()
    expect(document.activeElement).toBe(noticeOfLoad)
  })

  it('does not take the focus from elsewhere when the apply succeeds', async () => {
    await mountNotApplied()
    button('Apply again')!.click()
    input().focus()
    await flushPromises()
    expect(document.activeElement).toBe(input())
  })

  it('stays after another failed apply, and while the form is saved again', async () => {
    const { wrapper } = await mountNotApplied()
    reconfigure.mockResolvedValueOnce({ status: 'failed' })
    button('Apply again')!.click()
    await flushPromises()
    expect(wrapper.text()).toContain(notApplied)
    const writing = deferred<SaveOutcome>()
    write.mockReturnValueOnce(writing.promise)
    await edit('13')
    await submit()
    expect(wrapper.text()).toContain(notApplied)
    expect(button('Apply again')!.hasAttribute('disabled')).toBe(true)
    writing.resolve({ saved: true })
    await flushPromises()
    expect(wrapper.text()).not.toContain(notApplied)
  })

  it('says that it was an earlier save when a later one is rejected', async () => {
    const { wrapper } = await mountNotApplied()
    write.mockResolvedValueOnce({ saved: false, validations: { files: 'Too many.' } })
    await edit('99')
    await submit()
    const earlier = 'Earlier changes are saved, but not active yet.'
    expect(wrapper.text()).toContain(earlier)
    expect(wrapper.text()).not.toContain(notApplied)
    // Editing hides the field's message, but the edits are still not saved.
    await wrapper.get('#log-files').setValue('3')
    expect(wrapper.text()).toContain(earlier)
  })

  it('shows the reason', async () => {
    const slice = newSlice()
    await slice.load()
    reconfigure.mockResolvedValueOnce({ status: 'no such service' })
    await slice.save()
    const { wrapper } = await mountForm(slice)
    expect(wrapper.text()).toContain('no such service')
  })
})

describe('SettingsForm firewall checks', () => {
  function expectVerifying() {
    expect(saveButton().textContent?.trim()).toBe('Verifying…')
    expect(saveButton().getAttribute('aria-disabled')).toBe('true')
    expect(saveButton().disabled).toBe(false)
  }
  /** By Save, and by Enter in a field. */
  async function trySave() {
    saveButton().click()
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await vi.advanceTimersByTimeAsync(0)
  }
  const verify = vi.fn<(form: LogForm) => Promise<unknown>>()
  const answer = (files: string, message: string) => ({
    result: 'failed',
    validations: { 'general.files': message, [`general.${files}`]: 'Not a field.' },
  })
  beforeEach(() => {
    vi.useFakeTimers()
    verify.mockReset().mockResolvedValue({ result: 'ok' })
  })
  afterEach(() => vi.useRealTimers())

  async function mountChecked() {
    const slice = newSlice(verify)
    await slice.load()
    const mounted = await mountForm(slice)
    await vi.advanceTimersByTimeAsync(0)
    return { ...mounted, slice }
  }
  const settle = () => vi.advanceTimersByTimeAsync(350)

  it('checks the form as it was loaded, then as the user edits it', async () => {
    const { wrapper, slice } = await mountChecked()
    // The tab loads the form each time it is shown.
    await slice.load()
    await settle()
    expect(verify).toHaveBeenCalledExactlyOnceWith({ files: '31', levels: [] })
    await wrapper.get('#log-files').setValue('3')
    await settle()
    expect(verify).toHaveBeenLastCalledWith({ files: '3', levels: [] })
    expect(write).not.toHaveBeenCalled()
    expect(reconfigure).not.toHaveBeenCalled()
  })

  it("shows the firewall's message at the field, and disables Save", async () => {
    const { wrapper } = await mountChecked()
    verify.mockResolvedValue(answer('nope', 'Must be a number.'))
    await wrapper.get('#log-files').setValue('x')
    expectVerifying()
    await settle()
    expect(wrapper.text()).toContain('Must be a number.')
    expect(saveHint()).toBe(INVALID_HINT)
    await trySave()
    expect(write).not.toHaveBeenCalled()
  })

  it('shows no message about a value that has changed since, and enables Save when the answer passes', async () => {
    const { wrapper } = await mountChecked()
    verify.mockResolvedValue(answer('nope', 'Must be a number.'))
    await wrapper.get('#log-files').setValue('x')
    await settle()
    verify.mockResolvedValue({ result: 'ok' })
    await wrapper.get('#log-files').setValue('4')
    expect(wrapper.text()).not.toContain('Must be a number.')
    await settle()
    expect(wrapper.text()).not.toContain('Must be a number.')
    expect(isHeld()).toBe(false)
  })

  it('says that it verifies from an edit until its answer, and does not save', async () => {
    const { wrapper } = await mountChecked()
    await wrapper.get('#log-files').setValue('4')
    expectVerifying()
    await trySave()
    expect(write).not.toHaveBeenCalled()
    await settle()
    expect(save().hasAttribute('aria-disabled')).toBe(false)
    expect(isHeld()).toBe(false)
  })

  it('verifies an edit of a rejected value, then disables Save again if it still fails', async () => {
    const { wrapper } = await mountChecked()
    verify.mockResolvedValue(answer('nope', 'Must be a number.'))
    await wrapper.get('#log-files').setValue('x')
    await settle()
    expect(saveHint()).toBe(INVALID_HINT)
    // The failed check was about the value before.
    await wrapper.get('#log-files').setValue('y')
    expectVerifying()
    await trySave()
    await settle()
    expect(saveHint()).toBe(INVALID_HINT)
    expect(write).not.toHaveBeenCalled()
  })

  it('saves what the user has checked', async () => {
    const { wrapper } = await mountChecked()
    await wrapper.get('#log-files').setValue('4')
    await settle()
    save().click()
    await vi.advanceTimersByTimeAsync(0)
    expect(write).toHaveBeenCalledExactlyOnceWith({ files: '4', levels: [] })
  })

  it('works as before when the firewall cannot check', async () => {
    verify.mockRejectedValue(new Error('down'))
    const { wrapper } = await mountChecked()
    await wrapper.get('#log-files').setValue('4')
    await settle()
    expect(isHeld()).toBe(false)
  })
})
