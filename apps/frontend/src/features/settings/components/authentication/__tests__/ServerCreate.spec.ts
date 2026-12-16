import { isSelect, optionLabels } from '@/tests/select'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import ServerCreate from '../ServerCreate.vue'

enableAutoUnmount(afterEach)
beforeEach(() => {
  document.body.innerHTML = ''
})

const list = '/settings/authentication/servers'

async function openDrawer() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`${list}/create`)
  mount(ServerCreate, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router, createBootstrap()] },
  })
  await flushPromises()
  return router
}

type Control = HTMLInputElement
const all = <E extends Element = HTMLElement>(selector: string) => [
  ...document.body.querySelectorAll<E>(`.detail-drawer ${selector}`),
]
const text = (element: Element | null | undefined) => element?.textContent?.trim()
const controls = () => all<Control>(':is(input:not([type=hidden]), textarea)')
const labelOf = (control: Control) => text(control.labels?.[0])
const helpOf = (control: Control) =>
  text(document.getElementById(control.getAttribute('aria-describedby') ?? ''))
const notice = () => all('[role=note].v-alert')

describe('ServerCreate', () => {
  it('shows the cards and fields of the mock', async () => {
    await openDrawer()
    expect(text(document.querySelector('.detail-drawer h2'))).toBe('Add server')
    const cards = all('fieldset').map((card) => [
      text(card.querySelector('legend')),
      [...card.querySelectorAll<Control>('input:not([type=hidden])')].map((control) => [
        isSelect(control) ? 'select' : control.type,
        labelOf(control),
      ]),
    ])
    expect(cards).toEqual([
      [
        'Server',
        [
          ['text', 'Descriptive name'],
          ['select', 'Type'],
          ['text', 'Hostname or IP address'],
          ['text', 'Port'],
          ['select', 'Transport'],
          ['select', 'Protocol version'],
        ],
      ],
      [
        'Bind credentials',
        [
          ['text', 'User DN'],
          ['password', 'Password'],
        ],
      ],
      [
        'Search',
        [
          ['select', 'Search scope'],
          ['text', 'Base DN'],
          ['text', 'Authentication containers'],
          ['text', 'Extended query'],
          ['select', 'Initial template'],
          ['text', 'User naming attribute'],
        ],
      ],
      [
        'Users and groups',
        [
          ['checkbox', 'Read properties'],
          ['checkbox', 'Synchronize groups'],
          ['checkbox', 'Automatic user creation'],
        ],
      ],
    ])
  })

  it('has every control disabled and empty, with no choices', async () => {
    await openDrawer()
    expect(controls()).toHaveLength(17)
    for (const control of controls()) {
      expect(control.matches(':disabled'), labelOf(control)).toBe(true)
      if (isSelect(control)) {
        expect(optionLabels(control), labelOf(control)).toHaveLength(0)
      } else if (control.type === 'checkbox') {
        expect(control.checked, labelOf(control)).toBe(false)
      } else {
        expect(control.value + control.placeholder, labelOf(control)).toBe('')
      }
    }
  })

  it('says once that there is no API, and describes every card with it', async () => {
    await openDrawer()
    expect(notice().map(text)).toEqual([
      'OPNsense has no API for authentication servers yet, so this drawer is read-only.',
    ])
    const id = notice()[0]!.id
    expect(id).not.toBe('')
    const described = all('fieldset').map((card) => card.getAttribute('aria-describedby'))
    expect(described).toEqual([id, id, id, id])
  })

  it.each([
    ['Hostname or IP address', 'this hostname MUST match the Common Name (CN)'],
    ['Transport', 'private CAs on the Authorities tab of Certificates'],
    ['User DN', 'Leave empty to use anonymous binds'],
    ['Authentication containers', 'Example: OU=Freelancers,O=Company,DC=example,DC=com;'],
    ['Extended query', 'Example: &(objectClass=inetOrgPerson)(mail=*@example.com)'],
    ['User naming attribute', 'Typically "cn" (OpenLDAP, Novell eDirectory)'],
    ['Read properties', 'Normally the authentication only tries to bind'],
    ['Synchronize groups', 'Synchronize groups specified by memberOf'],
    ['Automatic user creation', 'allow the authenticator to create new local users'],
  ])('explains "%s"', async (label, help) => {
    await openDrawer()
    expect(helpOf(controls().find((control) => labelOf(control) === label)!)).toContain(help)
  })

  it('gives help to no other field', async () => {
    await openDrawer()
    expect(all('.help-tip')).toHaveLength(9)
  })

  it('has no Save, and returns to the list with Close', async () => {
    const router = await openDrawer()
    const buttons = all('button').filter((b) => !b.matches('.help-tip, [aria-label="Close"]'))
    expect(buttons.map(text)).toEqual(['Close'])
    buttons[0]!.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(list))
  })

  it('sends no request', async () => {
    // axios sends through XMLHttpRequest here.
    const send = vi.spyOn(XMLHttpRequest.prototype, 'send')
    const fetch = vi.spyOn(globalThis, 'fetch')
    onTestFinished(() => void vi.restoreAllMocks())
    await openDrawer()
    expect(send).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })
})
