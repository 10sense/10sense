import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import PrivilegesView from '../../views/PrivilegesView.vue'
import PrivilegeEditor from '../PrivilegeEditor.vue'
import { recordToasts, restoreConnection } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const LIST = '/settings/users/privileges'
const LOCKOUT = 'User api can not lock itself out'

const httpError = (status: number, data: unknown) =>
  new AxiosError('no', String(status), undefined, undefined, { status, data } as AxiosResponse)

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const search = {
  rows: [
    {
      id: 'page-all',
      name: 'All pages',
      match: '*',
      authority: 'unrestricted',
      users: [],
      groups: ['admins'],
    },
    {
      id: 'page-dash',
      name: 'Dashboard',
      match: 'index.php*\nui/core/dashboard',
      authority: [],
      users: ['root', 'api'],
      groups: [],
    },
  ],
}
const option = (value: string, selected: 0 | 1) => ({ value, selected })
const item = {
  priv: {
    users: { u1: option('root', 0), u2: option('api', 1) },
    groups: { g1: option('admins', 1) },
  },
}

// The tab and its drawer, as the shell shows them.
const Shell = defineComponent({
  render: () => [h('main', h(RouterView)), h(RouterView, { name: 'detail' })],
})
let router: Router

async function open(path: string) {
  const components = { default: PrivilegesView }
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: LIST, components },
      {
        path: `${LIST}/edit/:id`,
        components: { ...components, detail: PrivilegeEditor },
        props: { detail: true },
      },
      { path: '/:p(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  const wrapper = mount(Shell, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return wrapper
}

const drawer = () => document.querySelector<HTMLElement>('.route-drawer')!
const title = () => drawer().querySelector('.route-drawer h2')?.textContent?.trim()
const button = (name: string) =>
  [...drawer().querySelectorAll('button')].find((b) => b.textContent?.trim() === name)
const checkbox = (name: string) =>
  [...drawer().querySelectorAll('label')].find((l) => l.textContent?.trim() === name)!
    .control as HTMLInputElement
const checked = () =>
  [...drawer().querySelectorAll<HTMLInputElement>('input:checked')].map((i) => i.value)
const alerts = () =>
  [...drawer().querySelectorAll('[role=alert]')].map((a) => a.textContent?.trim()).join(' ')

/** An alert opens in its transition, so not at once. */
const alerted = (message: string) => vi.waitFor(() => expect(alerts()).toContain(message))

/** Presses Save once the form shows the last edit. */
async function save() {
  await flushPromises()
  button('Save')!.click()
  await flushPromises()
}

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(postSearch).mockReset().mockResolvedValue(search)
  vi.mocked(getJson).mockReset().mockResolvedValue(item)
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
})

describe('privileges tab', () => {
  it('lists the privileges with how many hold them', async () => {
    const wrapper = await open(LIST)
    expect(wrapper.get('main caption').text()).toBe('Privileges')
    expect(wrapper.findAll('main th[scope=col]').map((th) => th.text())).toEqual([
      'Privilege',
      'Users',
      'Groups',
    ])
    expect(
      wrapper.findAll('main tbody tr').map((tr) => tr.findAll('th, td').map((c) => c.text()))
    ).toEqual([
      ['All pages', '0', '1'],
      ['Dashboard', '2', '0'],
    ])
  })

  it('has no Save and no pending changes', async () => {
    const wrapper = await open(LIST)
    expect(wrapper.findAll('main button')).toEqual([])
  })

  it('opens the drawer from a row', async () => {
    const wrapper = await open(LIST)
    await wrapper.get('main tbody a').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(`${LIST}/edit/page-all`)
    expect(title()).toBe('All pages')
  })

  it('filters the list from the toolbar', async () => {
    const wrapper = await open(LIST)
    const input = wrapper.get('input[type=search]')
    await input.setValue('dash')
    expect(wrapper.findAll('main tbody th').map((th) => th.text())).toEqual(['Dashboard'])
    await input.setValue('nothing like it')
    expect(wrapper.get('main').text()).toContain('No privileges match the search.')
  })

  it('does not say that the filter matches nothing when the list could not be loaded', async () => {
    vi.mocked(postSearch).mockRejectedValueOnce(httpError(403, {}))
    const wrapper = await open(LIST)
    await wrapper.get('input[type=search]').setValue('dash')
    expect(wrapper.get('main').text()).not.toContain('No privileges match the search.')
  })

  it('reports why the list could not be loaded, and loads it again when the firewall answers', async () => {
    const { errors } = recordToasts()
    vi.mocked(postSearch).mockRejectedValueOnce(httpError(403, {}))
    const wrapper = await open(LIST)
    expect(errors()).toEqual([])
    expect(wrapper.get('main [role=alert]').text()).toContain('Could not load the privileges.')
    expect(wrapper.text()).not.toContain('There are no privileges.')
    restoreConnection()
    await flushPromises()
    expect(wrapper.find('main [role=alert]').exists()).toBe(false)
    expect(wrapper.findAll('main tbody tr')).toHaveLength(2)
  })

  it('loads the list again on Retry', async () => {
    vi.mocked(postSearch).mockRejectedValueOnce(httpError(403, {}))
    const wrapper = await open(LIST)
    const retry = wrapper.findAll('main [role=alert] button').find((b) => b.text() === 'Retry')!
    await retry.trigger('click')
    await flushPromises()
    expect(wrapper.find('main [role=alert]').exists()).toBe(false)
    expect(wrapper.findAll('main tbody tr')).toHaveLength(2)
  })
})

describe('privilege drawer', () => {
  it('shows the privilege, what it matches and who holds it', async () => {
    await open(`${LIST}/edit/page-all`)
    expect(title()).toBe('All pages')
    expect([...drawer().querySelectorAll('dt, dd')].map((e) => e.textContent)).toEqual([
      'Name',
      'All pages',
      'Id',
      'page-all',
      'Authority',
      'unrestricted',
    ])
    expect(drawer().querySelector('pre')?.textContent).toBe('*')
    expect(drawer().querySelector('pre')?.getAttribute('aria-label')).toBe('Match')
    expect(
      [...drawer().querySelectorAll('.section-card > h3, legend')].map((l) => l.textContent?.trim())
    ).toEqual(['Privilege', 'Match', 'Assigned to', 'Users', 'Groups'])
    expect(drawer().textContent).toContain('Saving applies the change at once.')
    expect(checked()).toEqual(['u2', 'g1'])
  })

  it('works by URL before the list has loaded', async () => {
    const answer = deferred<unknown>()
    vi.mocked(postSearch).mockReturnValue(answer.promise)
    await open(`${LIST}/edit/page-dash`)
    expect(title()).toBe('Privilege')
    expect(drawer().querySelector('[role=status]')?.textContent?.trim()).toBe('Loading…')
    expect(drawer().querySelectorAll('input')).toHaveLength(0)
    expect(button('Save')).toBeUndefined()

    answer.resolve(search)
    await flushPromises()
    expect(title()).toBe('Dashboard')
    expect(drawer().querySelector('pre')?.textContent).toBe('index.php*\nui/core/dashboard')
    expect(checked()).toEqual(['u2', 'g1'])
    expect(button('Save')).toBeDefined()
  })

  // get_item answers for any id, and set_item would assign it.
  it('says that an unknown id was not found, and does not offer to save it', async () => {
    await open(`${LIST}/edit/nope`)
    // Not a failure: a status, not an alert.
    expect(drawer().textContent).toContain('This entry was not found.')
    expect(alerts()).toBe('')
    expect(drawer().querySelectorAll('input')).toHaveLength(0)
    expect(button('Save')).toBeUndefined()
  })

  it('says that the list could not be loaded, not "not found", and loads it on Retry', async () => {
    const { errors } = recordToasts()
    vi.mocked(postSearch).mockRejectedValueOnce(httpError(403, {}))
    const wrapper = await open(`${LIST}/edit/page-all`)
    expect(errors()).toEqual([])
    const notices = wrapper.findAll('main [role=alert]')
    expect(notices).toHaveLength(1)
    expect(notices[0]!.text()).toContain('Could not load the privileges.')
    expect(drawer().textContent).not.toContain('This entry was not found.')
    expect(alerts()).toContain('Could not load the privileges.')
    expect(button('Save')).toBeUndefined()

    drawer().querySelector<HTMLElement>('[role=alert] button')!.click()
    await flushPromises()
    expect(alerts()).toBe('')
    expect(button('Save')).toBeDefined()
  })

  it('shows no assignment when that could not be loaded, and says why in the drawer', async () => {
    const { errors } = recordToasts()
    vi.mocked(getJson).mockRejectedValue(httpError(403, {}))
    await open(`${LIST}/edit/page-all`)
    expect(errors()).toEqual([])
    expect(alerts()).toContain(
      'Could not load who holds the privilege. The API key lacks the privilege for this action.'
    )
    expect(drawer().querySelectorAll('input')).toHaveLength(0)
    expect(button('Save')).toBeUndefined()

    vi.mocked(getJson).mockReset().mockResolvedValue(item)
    drawer().querySelector<HTMLElement>('[role=alert] button')!.click()
    await flushPromises()
    expect(alerts()).toBe('')
    expect(button('Save')).toBeDefined()
  })

  it('saves at once, without asking, and closes', async () => {
    await open(`${LIST}/edit/page-all`)
    checkbox('root').click()
    await save()
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/auth/priv/set_item/{id}',
      { priv: { users: 'u2,u1', groups: 'g1' } },
      { id: 'page-all' }
    )
    expect(router.currentRoute.value.path).toBe(LIST)
  })

  it('removes the last user and group', async () => {
    await open(`${LIST}/edit/page-all`)
    checkbox('api').click()
    checkbox('admins').click()
    await save()
    expect(vi.mocked(postJson).mock.calls[0]![1]).toEqual({ priv: { users: '', groups: '' } })
  })

  it('shows a validation message on its field', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'priv.users': 'Related item not found' },
    })
    await open(`${LIST}/edit/page-all`)
    checkbox('root').click()
    await save()
    const field = checkbox('root').closest('fieldset')!
    expect(field.textContent).toContain('Related item not found')
    expect(checkbox('root').getAttribute('aria-invalid')).toBe('true')
  })

  it.each([
    ['a lockout', httpError(500, { errorMessage: LOCKOUT }), LOCKOUT],
    [
      'a missing privilege',
      httpError(403, {}),
      'Could not save the privilege. The API key lacks the privilege for this action.',
    ],
    [
      'a lost connection',
      new AxiosError('timeout'),
      'Could not save the privilege. Check the connection to the firewall.',
    ],
  ])('keeps the selection and marks nothing saved after %s', async (_, error, message) => {
    const emit = vi.spyOn(bus, 'emit').mockClear()
    vi.mocked(postJson).mockRejectedValue(error)
    const wrapper = await open(`${LIST}/edit/page-all`)
    checkbox('root').click()
    checkbox('admins').click()
    await save()

    await alerted(message)
    expect(alerts()).toBe(message)
    expect(checked()).toEqual(['u1', 'u2'])
    expect(router.currentRoute.value.path).toBe(`${LIST}/edit/page-all`)
    expect(emit).not.toHaveBeenCalled()
    expect(postSearch).toHaveBeenCalledOnce()
    expect(
      wrapper
        .findAll('main tbody tr')[0]!
        .findAll('td')
        .map((td) => td.text())
    ).toEqual(['0', '1'])
  })

  it('keeps the selection of another privilege when a save is refused late', async () => {
    const answer = deferred<unknown>()
    vi.mocked(postJson).mockReturnValue(answer.promise)
    await open(`${LIST}/edit/page-all`)
    checkbox('root').click()
    await save()
    expect(postJson).toHaveBeenCalledOnce()
    await router.push(`${LIST}/edit/page-dash`)
    await flushPromises()
    checkbox('root').click()
    answer.reject(httpError(403, {}))
    await flushPromises()
    expect(checked()).toEqual(['u1', 'u2', 'g1'])
    expect(alerts()).toBe('')
  })
})
