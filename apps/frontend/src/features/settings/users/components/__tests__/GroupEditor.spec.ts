import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import itemFixture from '@/tests/fixtures/settings/auth-group-get.json'
import searchFixture from '@/tests/fixtures/settings/auth-group-search.json'
import { INVALID_HINT, saveHint, verified } from '@/tests/saveButton'
import GroupEditor from '../GroupEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const list = '/settings/users/groups'
const systemGroup = { group: itemFixture.group }
const userGroup = { group: { ...itemFixture.group, name: 'ops', scope: 'user', gid: '2000' } }

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson).mockReset().mockResolvedValue(userGroup)
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
})

async function openDrawer(id?: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(id ? `${list}/edit/${id}` : `${list}/create`)
  mount(GroupEditor, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return { path: () => router.currentRoute.value.path }
}

const $ = <E extends Element = HTMLElement>(selector: string) =>
  document.body.querySelector<E>(selector)
const all = (selector: string) => [...document.body.querySelectorAll<HTMLElement>(selector)]
const text = (el: Element | null | undefined) => el?.textContent?.trim()
const button = (name: string, within: ParentNode = document.body) =>
  [...within.querySelectorAll('button')].find((b) => text(b) === name)
const headings = () => all('.section-card > h3, .section-card > h2, .danger-zone > h2').map(text)
const validatePath = '/tensense/model/validate/{module}/{controller}/{path}/{uuid}'
/** What was saved, not what was checked. */
const saves = () =>
  vi.mocked(postJson).mock.calls.filter(([path]) => !String(path).startsWith('/tensense/model/'))
/** The check passes; only the save is refused. */
const refuseSaves = (validations: Record<string, string>) =>
  vi
    .mocked(postJson)
    .mockImplementation(async (path) =>
      String(path).startsWith('/tensense/model/')
        ? { result: 'ok' }
        : { result: 'failed', validations }
    )
const field = (name: string) => $<HTMLInputElement>(`#group-${name}`)!
const describedBy = (el: Element) =>
  el
    .getAttribute('aria-describedby')
    ?.split(' ')
    .map((id) => text(document.getElementById(id)))
    .join(' ')
const checkbox = (fieldset: string, label: string) => {
  const found = all(`#group-${fieldset} label`).find((l) => text(l) === label)
  return document.getElementById(found!.getAttribute('for')!) as HTMLInputElement
}

async function type(name: string, value: string) {
  field(name).value = value
  field(name).dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}

/** The entry of the privileges' tree; its dialog must be open. */
const privilege = (title: string) =>
  all('[role=treeitem]').find((item) => text(item.querySelector('.v-list-item-title')) === title)!
async function editPrivileges() {
  field('priv-toggle').click()
  await vi.waitFor(() => expect($('[role=tree]')).not.toBeNull())
}

/** Submits the form once the firewall has checked the last edit. */
async function submit() {
  await verified()
  $('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}

describe('GroupEditor', () => {
  it('shows a group in the cards of the mock', async () => {
    vi.mocked(getJson).mockResolvedValue(systemGroup)
    await openDrawer('a')
    expect(text($('.route-drawer h2'))).toBe('admins')
    expect(headings()).toEqual(['Group', 'Access', 'Danger zone'])
    expect(all('dl dt, dl dd').map(text)).toEqual(['Defined by', 'system', 'GID', '1999'])
    expect(field('name').value).toBe('admins')
    expect(field('description').value).toBe('System Administrators')
    expect(text($('#group-priv-selection'))).toMatch(/^1 selected\s*All pages$/)
    expect(checkbox('member', 'root').checked).toBe(true)
    expect(button('Save')).toBeDefined()
    expect(button('Cancel')).toBeDefined()
  })

  it('labels and describes its fields', async () => {
    await openDrawer('a')
    const labels = ['name', 'description', 'source_networks'].map((f) =>
      text($(`label[for="group-${f}"]`))
    )
    expect(labels).toEqual(['Group name*(required)', 'Description', 'Source networks'])
    expect(['priv', 'member'].map((f) => text($(`#group-${f} > legend`)))).toEqual([
      'Privileges',
      'Members',
    ])
    expect(describedBy(field('description'))).toContain('for your reference (not parsed).')
    expect(describedBy(field('member'))).toContain('users that are a member of this group')
    expect(describedBy(field('source_networks'))).toContain('prevent a non admin user')
  })

  it('creates a group: without values that only an existing one has, and without Remove', async () => {
    vi.mocked(getJson).mockResolvedValue({
      group: { ...userGroup.group, name: '', description: '', priv: {}, member: [] },
    })
    const { path } = await openDrawer()
    expect(text($('.route-drawer h2'))).toBe('Add group')
    expect($('dl')).toBeNull()
    expect(headings()).toEqual(['Group', 'Access'])
    await type('name', 'ops')
    await submit()
    expect(saves()).toEqual([
      [
        '/auth/group/add',
        { group: { name: 'ops', description: '', priv: '', member: '', source_networks: '' } },
      ],
    ])
    expect(path()).toBe(list)
  })

  it('saves what was changed, the last member and privilege included', async () => {
    const { path } = await openDrawer('a')
    await editPrivileges()
    expect(text(privilege('Diagnostics'))).toMatch(/0 \/ \d+$/)
    privilege('All pages').click()
    await flushPromises()
    button('Apply')!.click()
    checkbox('member', 'root').click()
    await flushPromises()
    expect(text($('#group-priv-selection'))).toBe('Nothing selected')
    // Apply is not a save.
    expect(saves()).toEqual([])
    await submit()
    expect(saves()[0]!.slice(1)).toEqual([
      {
        group: {
          name: 'ops',
          description: 'System Administrators',
          priv: '',
          member: '',
          source_networks: '',
        },
      },
      { uuid: 'a' },
    ])
    expect(path()).toBe(list)
  })

  it('shows rejected fields', async () => {
    refuseSaves({
      'group.name': 'Bad name.',
      'group.priv': 'Bad privilege.',
      'group.source_networks': 'Bad network.',
    })
    const { path } = await openDrawer('a')
    await type('description', 'Operators')
    await submit()
    expect(field('name').getAttribute('aria-invalid')).toBe('true')
    expect(describedBy(field('name'))).toContain('Bad name.')
    expect(text($('form'))).toContain('Bad network.')
    expect(field('priv-toggle').getAttribute('aria-invalid')).toBe('true')
    expect(describedBy(field('priv'))).toContain('Bad privilege.')
    expect(path()).toBe(`${list}/edit/a`)
  })

  it('marks the source networks invalid, and names the remove button of each', async () => {
    vi.mocked(getJson).mockResolvedValue({
      group: { ...systemGroup.group, source_networks: '10.0.0.0/8,192.168.0.0/16' },
    })
    refuseSaves({ 'group.source_networks': 'Bad network.' })
    await openDrawer('a')
    await type('description', 'Operators')
    await submit()
    expect(field('source_networks').getAttribute('aria-invalid')).toBe('true')
    const removers = all('.v-chip__close')
    expect(removers.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Remove 10.0.0.0/8',
      'Remove 192.168.0.0/16',
    ])
  })

  it('has the firewall check the group as it is edited, and shows what it says', async () => {
    await openDrawer('a')
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: {
        'group.name': 'A groupname must contain a maximum of 32 alphanumeric characters.',
      },
    })
    await type('name', 'bad name!')
    // The rule's own message shows first, then the firewall's.
    await vi.waitFor(() =>
      expect(describedBy(field('name'))).toContain('maximum of 32 alphanumeric characters')
    )
    expect(field('name').getAttribute('aria-invalid')).toBe('true')
    expect(vi.mocked(postJson)).toHaveBeenCalledWith(
      validatePath,
      { group: expect.objectContaining({ name: 'bad name!' }) },
      { module: 'auth', controller: 'group', path: 'group', uuid: 'a' }
    )
    // A rejection of the check keeps Save from asking the firewall again.
    expect(saveHint()).toBe(INVALID_HINT)
    expect(saves()).toEqual([])
  })

  it('says that a system group cannot be removed', async () => {
    vi.mocked(getJson).mockResolvedValue(systemGroup)
    await openDrawer('a')
    const remove = button('Remove group')!
    expect(remove.hasAttribute('disabled')).toBe(true)
    expect($('.route-drawer')?.textContent).toContain(
      'This group is defined by the system and cannot be removed.'
    )
    remove.click()
    await flushPromises()
    expect($('.confirm-popover')).toBeNull()
  })

  it('removes a group only after a confirmation, then closes', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    const { path } = await openDrawer('a')
    await type('name', 'edited')
    button('Remove group')!.click()
    await vi.waitFor(() => expect($('.confirm-popover')).not.toBeNull())
    expect(text($('.confirm-popover strong'))).toBe('Remove "ops"?')
    expect($('.confirm-popover')!.textContent).toContain(
      'Its members lose the privileges they have through it. This cannot be undone.'
    )
    expect(saves()).toEqual([])

    button('Remove group', $('.confirm-popover')!)!.click()
    await flushPromises()
    expect(saves()).toEqual([['/auth/group/del/{uuids}', {}, { uuids: 'a' }]])
    expect(path()).toBe(list)
  })

  it('stays open and says why when the group cannot be removed', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'not found' })
    const { path } = await openDrawer('a')
    button('Remove group')!.click()
    await vi.waitFor(() => expect($('.confirm-popover')).not.toBeNull())
    button('Remove group', $('.confirm-popover')!)!.click()
    await flushPromises()
    expect(text($('form [role="alert"]'))).toBe('Could not remove group "ops".')
    expect(path()).toBe(`${list}/edit/a`)
  })
})
