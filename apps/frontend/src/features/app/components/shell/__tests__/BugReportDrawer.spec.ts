import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { settingsPaths } from '@/features/settings/paths'
import { useBugReportStore } from '../../../stores/bugReportStore'
import { useUpdateAvailabilityStore } from '../../../stores/updateAvailabilityStore'
import BugReportButton from '../BugReportButton.vue'
import BugReportDrawer from '../BugReportDrawer.vue'

const access = vi.hoisted(() => ({ opens: true }))
vi.mock('../../../composables/useAccess', () => ({
  useAccess: () => ({ allows: () => true, opens: () => access.opens, opensTab: () => true }),
}))

enableAutoUnmount(afterEach)

let router: Router

/** As the shell has them: the button in the bar, the drawer while the report is open. */
const Shell = defineComponent({
  components: { BugReportButton, BugReportDrawer, RouterView },
  setup: () => ({ store: useBugReportStore() }),
  template: `
    <BugReportButton />
    <main tabindex="-1"><RouterView /></main>
    <BugReportDrawer v-if="store.isOpen" />`,
})

beforeEach(async () => {
  access.opens = true
  const pinia = createPinia()
  setActivePinia(pinia)
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/rules/:id', component: { template: '<h1 tabindex="-1">Rule</h1>' } },
      { path: '/other', component: { template: '<h1 tabindex="-1">Other</h1>' } },
      {
        path: settingsPaths.crashReports,
        component: { template: '<h1 tabindex="-1">Crash reports</h1>' },
      },
    ],
  })
  await router.push('/rules/secret-id?search=10.0.0.1')
  mount(Shell, { attachTo: document.body, global: { plugins: [pinia, router] } })
  await flushPromises()
})

const drawer = () => document.querySelector<HTMLElement>('[role=dialog]')
const opener = () => document.querySelector<HTMLElement>('button[aria-label="Report a bug"]')!
const title = () => drawer()!.querySelector('input')!
const report = () => drawer()!.querySelector('textarea')!
const control = (text: string) =>
  [...drawer()!.querySelectorAll<HTMLElement>('a, button')].find(
    (el) => el.textContent?.trim() === text
  )
const create = () => control('Create issue on GitHub')!

async function click(el: HTMLElement) {
  el.focus()
  // jsdom does not follow links to another document.
  el.addEventListener('click', (event) => event.preventDefault(), { once: true })
  el.click()
  await flushPromises()
}
async function type(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  el.value = value
  el.dispatchEvent(new Event('input'))
  await flushPromises()
}
const openReport = () => click(opener())
const pressEscape = async () => {
  title().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await flushPromises()
}

describe('BugReportDrawer', () => {
  it('opens over the page, with the hints and the context in the text', async () => {
    useUpdateAvailabilityStore().installed = '26.7.7'
    await openReport()
    expect(router.currentRoute.value.path).toBe('/rules/secret-id')
    expect(drawer()!.querySelector('h2')!.textContent).toBe('Report a bug')
    expect([...drawer()!.querySelectorAll('p')].map((p) => p.textContent?.trim())).toEqual([
      'This bug report goes to the developers of the 10sense plugin, not to the OPNsense team. ' +
        'To file an OPNsense crash report, go to Crash reports.',
      'Please describe the issue and attach screenshots.',
      'Your help is much appreciated. Thank you for submitting a bug report.',
      'Your report will be public. You can add screenshots on GitHub, in the next step.',
    ])
    expect(title().value).toBe('')
    expect(report().value).toContain('- OPNsense: 26.7.7')
    expect(report().value).toContain('- Page: /rules/:id\n')
  })

  it('does not say which record, search or firewall the page was about', async () => {
    await openReport()
    expect(report().value).not.toMatch(/secret-id|10\.0\.0\.1|localhost/)
    expect(report().value).not.toContain('OPNsense')
  })

  it('has fields with labels, both required', async () => {
    await openReport()
    for (const [field, name] of [
      [title(), 'Title'],
      [report(), 'Report'],
    ] as const) {
      expect(document.querySelector(`label[for="${field.id}"]`)!.textContent).toContain(name)
    }
  })

  it('goes to GitHub only with a title and a report', async () => {
    await openReport()
    const reason = () => create().closest('[tabindex="0"]')?.getAttribute('aria-label')
    expect(create().tagName).toBe('BUTTON')
    expect(create().hasAttribute('disabled')).toBe(true)
    expect(reason()).toBe('Enter a title first.')

    await type(title(), 'Broken')
    expect(reason()).toBeUndefined()
    expect(create().tagName).toBe('A')

    await type(report(), ' ')
    expect(reason()).toBe('Describe the issue first.')
    expect(create().hasAttribute('href')).toBe(false)
  })

  it('says so when the report is too long for a link', async () => {
    await openReport()
    await type(title(), 'Broken')
    await type(report(), 'a'.repeat(6000))
    expect(create().hasAttribute('href')).toBe(false)
    expect(report().getAttribute('aria-invalid')).toBe('true')
    expect(drawer()!.textContent).toContain('The report is too long for GitHub.')
  })

  it('says so at the title when that is too long', async () => {
    await openReport()
    await type(title(), 'a'.repeat(6000))
    expect(create().hasAttribute('href')).toBe(false)
    expect(title().getAttribute('aria-invalid')).toBe('true')
    expect(report().getAttribute('aria-invalid')).toBeNull()
    expect(drawer()!.textContent).toContain('The title can have at most 256 characters.')
    await type(title(), 'a'.repeat(256))
    expect(create().hasAttribute('href')).toBe(true)
  })

  it('ties the note that it is public to the report', async () => {
    await openReport()
    const note = document.getElementById(report().getAttribute('aria-describedby')!)
    expect(note!.textContent).toContain('Your report will be public.')
  })

  it('knows that the middle button opened GitHub, and that the right one did not', async () => {
    await openReport()
    await type(title(), 'Broken')
    const release = async (button: number) => {
      create().dispatchEvent(new MouseEvent('mouseup', { button, bubbles: true }))
      await flushPromises()
    }
    await release(2)
    expect(control('Cancel')).toBeDefined()
    await release(1)
    expect(control('Cancel')).toBeUndefined()
  })

  it('links to the new issue in a new tab, and stays open without Cancel', async () => {
    await openReport()
    await type(title(), 'Broken')
    await type(report(), 'It is')
    const link = create() as HTMLAnchorElement
    expect(link.target).toBe('_blank')
    expect(link.rel).toBe('noopener noreferrer')
    expect(link.querySelector('svg')).not.toBeNull()
    const query = new URL(link.href).searchParams
    expect([query.get('title'), query.get('body')]).toEqual(['Broken', 'It is'])

    await click(link)
    expect(report().value).toBe('It is')
    expect(control('Cancel')).toBeUndefined()
    await type(report(), 'It is, still')
    expect(control('Cancel')).toBeDefined()
  })

  it('takes the focus, and gives it back to its button however it closes', async () => {
    const ways = [
      () => click(drawer()!.querySelector<HTMLElement>('button[aria-label="Close"]')!),
      () => click(control('Cancel')!),
      pressEscape,
    ]
    for (const close of ways) {
      await openReport()
      expect(document.activeElement).toBe(drawer()!.querySelector('h2'))
      title().focus()
      await close()
      expect(drawer()).toBeNull()
      expect(document.activeElement).toBe(opener())
    }
  })

  it('keeps the draft on Escape and discards it on Cancel', async () => {
    await openReport()
    await type(title(), 'Broken')
    await pressEscape()
    await openReport()
    expect(title().value).toBe('Broken')
    await click(control('Cancel')!)
    await openReport()
    expect(title().value).toBe('')
  })

  it('leads to the crash reports of OPNsense, also from that page, and keeps the draft', async () => {
    for (const from of ['/other', settingsPaths.crashReports]) {
      await router.push(from)
      await openReport()
      await type(title(), 'Broken')
      control('Crash reports')!.click()
      await flushPromises()
      expect(router.currentRoute.value.path).toBe(settingsPaths.crashReports)
      expect(drawer()).toBeNull()
    }
    await openReport()
    expect(title().value).toBe('Broken')
  })

  it('does not offer the crash reports to who cannot open them', async () => {
    access.opens = false
    await openReport()
    expect(drawer()!.querySelector('[role=note]')!.textContent).toContain('10sense plugin')
    expect(drawer()!.textContent).not.toContain('Crash reports')
    expect(control('Crash reports')).toBeUndefined()
  })

  it('closes when the page under it changes, and keeps the draft', async () => {
    await openReport()
    await type(title(), 'Broken')
    await router.push('/other')
    await flushPromises()
    expect(drawer()).toBeNull()
    await openReport()
    expect(title().value).toBe('Broken')
    expect(report().value).toContain('- Page: /rules/:id\n')
  })
})
