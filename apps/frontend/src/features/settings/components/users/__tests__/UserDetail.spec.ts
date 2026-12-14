import { choose } from '@/tests/select'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, type Pinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson, postSearch } from '@/lib/api'
import userFixture from '@/tests/fixtures/settings/auth-user-get.json'
import seedFixture from '@/tests/fixtures/settings/auth-user-new_otp_seed.handmade.json'
import UserApiKeys from '../UserApiKeys.vue'
import UserDetail from '../UserDetail.vue'
import { useUsersStore } from '../../../stores/users/users'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

const list = '/settings/users/users'
const refusal = (errorMessage: string) =>
  new AxiosError('failed', undefined, undefined, undefined, {
    status: 500,
    data: { errorMessage },
  } as AxiosResponse)

let user: Record<string, unknown>
let wrapper: VueWrapper
let pinia: Pinia

beforeEach(() => {
  user = {
    ...userFixture.user,
    name: 'alice',
    scope: 'user',
    uid: '2000',
    // The real list is long, which makes every test slow.
    priv: { 'page-all': userFixture.user.priv['page-all'] },
  }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/auth/user/new_otp_seed' ? seedFixture : { user: { ...user } }
    )
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  vi.mocked(postSearch).mockReset().mockResolvedValue({ rows: [] })
})

async function open(path = 'edit/u1') {
  const page = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: list, component: page },
      { path: `${list}/create`, component: UserDetail },
      { path: `${list}/edit/:id`, component: UserDetail, props: true },
    ],
  })
  await router.push(`${list}/${path}`)
  pinia = createPinia()
  wrapper = mount(RouterView, {
    attachTo: document.body,
    global: {
      plugins: [pinia, router, createBootstrap()],
      // Phase 2.6's; this spec is about what it is given.
      stubs: { UserApiKeys: true },
    },
  })
  await flushPromises()
  return router
}

const byId = <T extends HTMLElement = HTMLInputElement>(id: string) =>
  document.getElementById(id) as T
const field = (name: string) => byId(`user-${name}`)
const button = (label: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)
const tabNames = () =>
  [...document.querySelectorAll('[role=tab]')].map((t) => t.textContent?.trim())
const cards = (tab: string) =>
  [...byId(`user-tab-${tab}`).querySelectorAll('.settings-card')].map((card) =>
    card.querySelector('legend, h2')?.textContent?.trim()
  )
const labelOf = (id: string) => document.querySelector(`label[for="${id}"]`)?.textContent?.trim()

async function type(name: string, value: string) {
  const input = field(name)
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}
const selectShell = (label: string) => choose(byId('user-shell'), label)
async function click(label: string) {
  button(label)!.click()
  await flushPromises()
}
async function submit() {
  byId<HTMLFormElement>('user-form').requestSubmit()
  await flushPromises()
}
/** The last user that was saved. */
const sent = () => (vi.mocked(postJson).mock.lastCall![1] as { user: Record<string, unknown> }).user

describe('UserDetail', () => {
  it('has the tabs and cards of the mock', async () => {
    await open()
    expect(document.querySelector('.offcanvas-title')?.textContent).toBe('alice')
    expect(tabNames()).toEqual(['Basic', '2FA', 'SSH', 'API'])
    expect(cards('basic')).toEqual(['User', 'Membership', 'Remove'])
    expect(cards('otp')).toEqual(['One-time password'])
    expect(cards('ssh')).toEqual(['Secure Shell'])
    expect(byId('user-tab-basic').textContent).toContain('Defined By')
    expect(byId('user-tab-basic').textContent).toContain('2000')
    expect(button('Save')).toBeDefined()
  })

  it('gives the API tab the user as saved', async () => {
    await open()
    await type('name', 'renamed')
    expect(wrapper.findComponent(UserApiKeys).props()).toEqual({ uuid: 'u1', username: 'alice' })
    expect(byId('user-tab-api').contains(wrapper.findComponent(UserApiKeys).element)).toBe(true)
  })

  it('creates a user without an API tab, removal or ids', async () => {
    await open('create')
    expect(document.querySelector('.offcanvas-title')?.textContent).toBe('Add user')
    expect(tabNames()).toEqual(['Basic', '2FA', 'SSH'])
    expect(cards('basic')).toEqual(['User', 'Membership'])
    expect(byId('user-tab-basic').textContent).not.toContain('Defined By')
    await type('name', 'bob')
    await submit()
    expect(postJson).toHaveBeenCalledWith('/auth/user/add', expect.anything())
    expect(sent().name).toBe('bob')
  })

  it('labels every control', async () => {
    await open()
    const texts = {
      disabled: 'Disabled',
      name: 'Username',
      password: 'Password',
      scrambled_password: 'Scrambled Password',
      descr: 'Full name',
      email: 'E-mail',
      comment: 'Comment',
      landing_page: 'Preferred landing page',
      language: 'Language',
      shell: 'Login shell',
      expires: 'Expiration date',
      otp_seed: 'OTP seed',
      authorizedkeys: 'Authorized Keys',
    }
    expect(Object.keys(texts).map((name) => labelOf(`user-${name}`))).toEqual(Object.values(texts))
    for (const [name, label] of [
      ['group_memberships', 'Group membership'],
      ['priv', 'Privileges'],
    ] as const) {
      expect(field(name).querySelector('legend')?.textContent?.trim()).toBe(label)
    }
    const help = field('expires').getAttribute('aria-describedby')!
    expect(byId(help).textContent).toContain('MM/DD/YYYY')
  })

  it('masks the password and leaves it alone when it is not typed', async () => {
    await open()
    expect(field('password').type).toBe('password')
    expect(field('password').value).toBe('')
    await type('descr', 'Alice')
    await submit()
    expect(sent()).toMatchObject({ descr: 'Alice' })
    expect(sent()).not.toHaveProperty('password')
  })

  it('closes after a save', async () => {
    const router = await open()
    await submit()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(list))
  })

  it('shows one summary that leads to a rejected field on a hidden tab', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'user.name': 'Already exists.', 'user.authorizedkeys': 'Bad key.' },
    })
    const router = await open()
    await submit()
    expect(router.currentRoute.value.path).toBe(`${list}/edit/u1`)
    const summaries = () =>
      [...document.querySelectorAll('.detail-drawer [role=alert]')].filter((a) =>
        a.textContent?.includes('need to be corrected')
      )
    // BAlert renders its content a frame later.
    await vi.waitFor(() => expect(summaries()).not.toEqual([]))
    const alerts = summaries()
    expect(alerts).toHaveLength(1)
    expect(alerts[0]!.textContent).toContain('Already exists.')
    for (const [name, message] of [
      ['name', 'Already exists.'],
      ['authorizedkeys', 'Bad key.'],
    ] as const) {
      expect(field(name).getAttribute('aria-invalid')).toBe('true')
      const ids = field(name).getAttribute('aria-describedby')!.split(' ')
      expect(ids.map((id) => byId(id).textContent).join()).toContain(message)
    }

    const link = [...alerts[0]!.querySelectorAll('a')].find(
      (a) => a.textContent?.trim() === 'SSH: Authorized Keys'
    )!
    link.click()
    await vi.waitFor(() => expect(document.activeElement).toBe(field('authorizedkeys')))
  })

  it.each([
    ['name', 'shell', () => selectShell('/bin/sh')],
    ['password', 'scrambled_password', () => field('scrambled_password').click()],
  ])('hides the message of %s once %s is changed', async (name, _, change) => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { [`user.${name}`]: 'Not accepted.' },
    })
    await open()
    await submit()
    expect(field(name).getAttribute('aria-invalid')).toBe('true')
    change()
    await flushPromises()
    expect(field(name).getAttribute('aria-invalid')).not.toBe('true')
    expect(document.body.textContent).not.toContain('Not accepted.')
  })

  it('forgets every secret when the drawer is left', async () => {
    user.otp_seed = 'STOREDSEED'
    vi.mocked(postJson).mockResolvedValue({ result: 'failed' })
    const router = await open()
    const state = () => JSON.stringify(useUsersStore(pinia).$state)
    await type('password', 'new secret')
    await click('Generate new seed')
    await submit()
    expect(sent()).toMatchObject({ password: 'new secret', otp_seed: seedFixture.seed })
    expect(state()).toContain('STOREDSEED')

    await router.push(list)
    await flushPromises()
    for (const secret of ['STOREDSEED', 'new secret', seedFixture.seed]) {
      expect(state()).not.toContain(secret)
    }
  })

  it('shows verbatim why the firewall refuses a save', async () => {
    vi.mocked(postJson).mockRejectedValue(refusal('User alice can not lock itself out'))
    const router = await open()
    await submit()
    await vi.waitFor(() =>
      expect(document.querySelector('#user-form [role=alert]')?.textContent).toContain(
        'User alice can not lock itself out'
      )
    )
    expect(router.currentRoute.value.path).toBe(`${list}/edit/u1`)
  })

  it('says that a user could not be loaded', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('offline'))
    await open()
    expect(document.querySelector('.detail-drawer [role=alert]')?.textContent).toContain(
      'Could not load the user.'
    )
    expect(button('Save')).toBeUndefined()
  })

  describe('OTP seed', () => {
    function expectHidden() {
      expect(field('otp_seed').value).toBe('')
      expect(field('otp_seed').readOnly).toBe(true)
      expect(document.body.innerHTML).not.toContain('SEED')
    }
    function expectShown(seed: string) {
      expect(field('otp_seed').value).toBe(seed)
      expect(field('otp_seed').readOnly).toBe(false)
    }
    /** Two would look like a new password and its confirmation: a browser fills in both. */
    function expectOnePassword() {
      const inputs = [
        ...document.querySelectorAll('input[type=password], [autocomplete$=password]'),
      ]
      expect(inputs.map((input) => input.id)).toEqual(['user-password'])
      expect(field('otp_seed').type).toBe('text')
      expect(field('otp_seed').autocomplete).toBe('off')
    }

    it('is never taken for a password, hidden, shown or generated', async () => {
      user.otp_seed = 'STOREDSEED'
      await open()
      expectOnePassword()
      await click('Show seed')
      expectOnePassword()
      await click('Generate new seed')
      expectOnePassword()
    })

    it('cannot be changed while hidden, and is saved as it was', async () => {
      user.otp_seed = 'STOREDSEED'
      await open()
      await type('otp_seed', 'filled in by the browser')
      await submit()
      expect(sent().otp_seed).toBe('STOREDSEED')
    })

    it('can be reached from the error summary while hidden', async () => {
      user.otp_seed = 'STOREDSEED'
      vi.mocked(postJson).mockResolvedValue({
        result: 'failed',
        validations: { 'user.otp_seed': 'Bad seed.' },
      })
      await open()
      await submit()
      const link = await vi.waitUntil(() =>
        [...document.querySelectorAll('a')].find((a) => a.textContent?.trim() === '2FA: OTP seed')
      )
      link.click()
      await vi.waitFor(() => expect(document.activeElement).toBe(field('otp_seed')))
    })

    it('is hidden until the user asks for it, and can be hidden again', async () => {
      user.otp_seed = 'STOREDSEED'
      await open()
      expectHidden()
      await click('Show seed')
      expectShown('STOREDSEED')
      await click('Hide seed')
      expectHidden()
    })

    it('has nothing to hide when there is none', async () => {
      await open()
      expectShown('')
      expect(button('Show seed')).toBeUndefined()
      await type('otp_seed', 'TYPED')
      expectShown('TYPED')
    })

    it('is generated, shown and saved only with the user', async () => {
      user.otp_seed = 'STOREDSEED'
      await open()
      await click('Generate new seed')
      expectShown(seedFixture.seed)
      expect(postJson).not.toHaveBeenCalled()
      await submit()
      expect(sent().otp_seed).toBe(seedFixture.seed)
    })

    it('says why none was generated', async () => {
      await open()
      vi.mocked(getJson).mockRejectedValue(new Error('offline'))
      await click('Generate new seed')
      expect(byId('user-tab-otp').querySelector('[role=alert]')?.textContent).toContain(
        'Could not generate a new OTP seed.'
      )
    })

    it('is hidden again for the next user', async () => {
      user.otp_seed = 'STOREDSEED'
      const router = await open()
      await click('Show seed')
      user.otp_seed = 'OTHERSEED'
      await router.push(`${list}/edit/u2`)
      await flushPromises()
      expectHidden()
      await click('Show seed')
      expectShown('OTHERSEED')
    })

    it('does not reach the next user when it is generated too late', async () => {
      const router = await open()
      let answer!: (value: unknown) => void
      vi.mocked(getJson).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
      await click('Generate new seed')
      await router.push(`${list}/edit/u2`)
      await flushPromises()
      answer(seedFixture)
      await flushPromises()
      expect(field('otp_seed').value).toBe('')
    })
  })

  // Opening the confirmation is slow on a busy machine.
  describe('removal', { timeout: 15_000 }, () => {
    async function ask() {
      button('Remove user')!.click()
      await vi.waitFor(
        () => expect(button('Remove user')!.getAttribute('aria-expanded')).toBe('true'),
        { timeout: 4000 }
      )
    }
    beforeEach(() => void vi.mocked(postJson).mockResolvedValue({ result: 'deleted' }))

    it('warns of a lockout and removes nothing until confirmed', async () => {
      const router = await open()
      await ask()
      expect(document.body.textContent).toContain('Remove "alice"?')
      expect(document.body.textContent).toContain('locks you out')
      expect(postJson).not.toHaveBeenCalled()
      await click('Proceed')
      expect(postJson).toHaveBeenCalledWith('/auth/user/del/{uuids}', {}, { uuids: 'u1' })
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(list))
    })

    it('removes nothing when cancelled', async () => {
      await open()
      await ask()
      const cancel = document.querySelector('.popover')!.querySelectorAll('button')[1]!
      expect(cancel.textContent?.trim()).toBe('Cancel')
      cancel.click()
      await flushPromises()
      expect(postJson).not.toHaveBeenCalled()
    })

    it('shows verbatim why the firewall refuses, and stays open', async () => {
      const message = 'Not allowed to remove logged in user alice'
      vi.mocked(postJson).mockRejectedValue(refusal(message))
      const router = await open()
      await ask()
      await click('Proceed')
      expect(byId('user-tab-basic').querySelector('[role=alert]')?.textContent).toContain(message)
      expect(router.currentRoute.value.path).toBe(`${list}/edit/u1`)
    })

    it('is disabled for a system user, and says why', async () => {
      user.scope = 'system'
      await open()
      expect(cards('basic')).toContain('Remove')
      const remove = button('Remove user')!
      expect(remove.hasAttribute('disabled')).toBe(true)
      expect(byId('user-tab-basic').textContent).toContain(
        'This user is defined by the system and cannot be removed.'
      )
    })
  })
})
