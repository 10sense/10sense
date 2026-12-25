import { recordToasts } from '@/tests/toasts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, type Pinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson, postSearch } from '@/lib/api'
import { copyImage } from '@/lib/clipboard'
import { saveBase64 } from '@/lib/download'
import userFixture from '@/tests/fixtures/settings/auth-user-get.json'
import seedFixture from '@/tests/fixtures/settings/auth-user-new_otp_seed.handmade.json'
import { verified } from '@/tests/saveButton'
import UserApiKeys from '../UserApiKeys.vue'
import UserEditor from '../UserEditor.vue'
import { useUsersStore } from '../../stores/users'

// Its image, as the text that it encodes.
vi.mock('qrcode', () => ({
  default: { toDataURL: async (text: string) => `data:image/png;base64,${btoa(text)}` },
}))
vi.mock('@/lib/clipboard', () => ({
  copyImage: vi.fn(async () => ({ copied: true, message: { key: 'app.clipboard.copied' } })),
  copyText: vi.fn(),
}))
vi.mock('@/lib/download', () => ({ saveBase64: vi.fn(), saveText: vi.fn() }))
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
      { path: `${list}/create`, component: UserEditor },
      { path: `${list}/edit/:id`, component: UserEditor, props: true },
    ],
  })
  await router.push(`${list}/${path}`)
  pinia = createPinia()
  wrapper = mount(RouterView, {
    attachTo: document.body,
    global: {
      plugins: [pinia, router],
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
  [...document.querySelectorAll('button')].find(
    (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === label
  )
const tabNames = () =>
  [...document.querySelectorAll('[role=tab]')].map((t) => t.textContent?.trim())
const cards = (tab: string) =>
  [
    ...byId(`user-tab-${tab}`).querySelectorAll(
      '.section-card > h3, .detail-section > legend, .section-card > h2, .danger-zone > h2'
    ),
  ].map((heading) => heading.textContent?.trim())
const labelOf = (id: string) => document.querySelector(`label[for="${id}"]`)?.textContent?.trim()

async function type(name: string, value: string) {
  const input = field(name)
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}
async function click(label: string) {
  button(label)!.click()
  await flushPromises()
}
/** Submits the form once the firewall has checked the last edit. */
async function submit() {
  await verified()
  byId<HTMLFormElement>('user-form').requestSubmit()
  await flushPromises()
}
/** The requests that save; the live checks post too. */
const saves = () =>
  vi.mocked(postJson).mock.calls.filter(([path]) => !String(path).startsWith('/tensense/model/'))
/** The removal requests; the live checks post too. */
const removals = () =>
  vi.mocked(postJson).mock.calls.filter(([path]) => String(path).startsWith('/auth/user/del'))
/** The last user that was saved. */
const sent = () => (saves().at(-1)![1] as { user: Record<string, unknown> }).user

describe('UserEditor', () => {
  it('has the tabs and cards of the mock', async () => {
    await open()
    expect(document.querySelector('.route-drawer h2')?.textContent).toBe('alice')
    expect(tabNames()).toEqual(['Basic', '2FA', 'SSH', 'API'])
    expect(cards('basic')).toEqual(['User', 'Membership', 'Danger zone'])
    expect(cards('otp')).toEqual(['One-time password'])
    expect(cards('ssh')).toEqual([])
    expect(byId('user-tab-basic').textContent).toContain('Defined by')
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
    expect(document.querySelector('.route-drawer h2')?.textContent).toBe('Add user')
    expect(tabNames()).toEqual(['Basic', '2FA', 'SSH'])
    expect(cards('basic')).toEqual(['User', 'Membership'])
    expect(byId('user-tab-basic').textContent).not.toContain('Defined by')
    await type('name', 'bob')
    await submit()
    expect(postJson).toHaveBeenCalledWith('/auth/user/add', expect.anything())
    expect(sent().name).toBe('bob')
  })

  it('labels every control', async () => {
    await open()
    const texts = {
      disabled: 'Disabled',
      name: 'Username*(required)',
      password: 'Password',
      scrambled_password: 'Scrambled password',
      descr: 'Full name',
      email: 'Email',
      comment: 'Comment',
      landing_page: 'Preferred landing page',
      language: 'Language',
      shell: 'Login shell',
      expires: 'Expiration date',
      otp_seed: 'OTP seed',
      authorizedkeys: 'Authorized keys',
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
    for (const [name, text] of [
      ['authorizedkeys', 'Public keys that may log in as this user.'],
      ['otp_seed', 'Base32 seed for an authenticator app.'],
    ] as const) {
      expect(byId(field(name).getAttribute('aria-describedby')!).textContent).toContain(text)
    }
  })

  it('picks privileges in a dialog, and saves them with the drawer only', async () => {
    user.priv = {
      'page-all': userFixture.user.priv['page-all'],
      'page-diagnostics-arptable': { value: 'Diagnostics: ARP Table', selected: 1 },
    }
    await open()
    expect(byId('user-priv-selection').textContent).toMatch(/Diagnostics\s*1$/)
    byId('user-priv-toggle').click()
    await vi.waitFor(() => expect(document.querySelector('[role=tree]')).not.toBeNull())
    const group = [...document.querySelectorAll<HTMLElement>('[role=treeitem]')].find((item) =>
      item.textContent?.includes('Diagnostics')
    )!
    group.querySelector('input')!.click()
    await flushPromises()
    await click('Apply')
    expect(byId('user-priv-selection').textContent).not.toContain('Diagnostics')
    expect(saves()).toEqual([])
    const kept = userFixture.user.priv['page-all'].selected ? 'page-all' : ''
    await submit()
    expect(sent().priv).toBe(kept)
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
    await type('descr', 'Alice')
    await submit()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(list))
  })

  it('shows a rejection at its field, also on a tab that is not shown', async () => {
    vi.mocked(postJson).mockImplementation(async (path) =>
      String(path).startsWith('/tensense/model/')
        ? { result: 'ok' }
        : {
            result: 'failed',
            validations: { 'user.name': 'Already exists.', 'user.authorizedkeys': 'Bad key.' },
          }
    )
    const router = await open()
    await type('descr', 'Alice')
    await submit()
    expect(router.currentRoute.value.path).toBe(`${list}/edit/u1`)
    for (const [name, message] of [
      ['name', 'Already exists.'],
      ['authorizedkeys', 'Bad key.'],
    ] as const) {
      expect(field(name).getAttribute('aria-invalid')).toBe('true')
      const ids = field(name).getAttribute('aria-describedby')!.split(' ')
      expect(ids.map((id) => byId(id).textContent).join()).toContain(message)
    }
    // The firewall's messages are at the fields, with no summary above the tabs.
    expect(document.body.textContent).not.toContain('need to be corrected')
  })

  it('has the firewall check the user as it is edited, and shows what it says', async () => {
    await open()
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'user.name': 'A username must contain alphanumeric characters.' },
    })
    await type('name', 'bad name!')
    await vi.waitFor(() => expect(field('name').getAttribute('aria-invalid')).toBe('true'))
    expect(vi.mocked(postJson)).toHaveBeenCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { user: expect.objectContaining({ name: 'bad name!' }) },
      { module: 'auth', controller: 'user', path: 'user', uuid: 'u1' }
    )
    expect((vi.mocked(postJson).mock.lastCall![1] as { user: object }).user).not.toHaveProperty(
      'password'
    )
  })

  it('hides the message of the password once the scrambled password is ticked', async () => {
    vi.mocked(postJson).mockImplementation(async (path) =>
      String(path).startsWith('/tensense/model/')
        ? { result: 'ok' }
        : { result: 'failed', validations: { 'user.password': 'A password is required.' } }
    )
    await open()
    await type('descr', 'Alice')
    await submit()
    expect(field('password').getAttribute('aria-invalid')).toBe('true')
    field('scrambled_password').click()
    await flushPromises()
    expect(field('password').getAttribute('aria-invalid')).not.toBe('true')
    expect(document.body.textContent).not.toContain('A password is required.')
  })

  it('marks a tab that is not shown when a field on it has a message', async () => {
    vi.mocked(postJson).mockImplementation(async (path) =>
      String(path).startsWith('/tensense/model/')
        ? { result: 'ok' }
        : { result: 'failed', validations: { 'user.authorizedkeys': 'Bad key.' } }
    )
    await open()
    await type('descr', 'Alice')
    await submit()
    const tab = (name: string) =>
      [...document.querySelectorAll('[role=tab]')].find((t) => t.textContent?.includes(name))!
    expect(tab('SSH').textContent).toContain('(has fields to correct)')
    expect(tab('Basic').textContent).not.toContain('(has fields to correct)')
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
    await type('descr', 'Alice')
    await submit()
    await vi.waitFor(() =>
      expect(document.querySelector('#user-form [role=alert]')?.textContent).toContain(
        'User alice can not lock itself out'
      )
    )
    expect(router.currentRoute.value.path).toBe(`${list}/edit/u1`)
  })

  it('says that a user could not be loaded', async () => {
    const { errors } = recordToasts()
    vi.mocked(getJson).mockRejectedValue(new Error('offline'))
    await open()
    expect(errors()).toEqual([])
    // Other alerts in the drawer are empty live regions.
    const alerts = () =>
      [...document.querySelectorAll('.route-drawer [role=alert]')]
        .map((a) => a.textContent?.trim())
        .join('')
    expect(alerts()).toContain('Could not load the user.')
    expect(document.querySelector('#user-form')).toBeNull()
    expect(button('Save')).toBeUndefined()

    vi.mocked(getJson).mockResolvedValue({ user: { ...user } })
    button('Retry')!.click()
    await flushPromises()
    expect(alerts()).toBe('')
    expect(button('Save')).toBeDefined()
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
      await type('descr', 'Alice')
      await submit()
      expect(sent().otp_seed).toBe('STOREDSEED')
    })

    it('is hidden until the user asks for it, and can be hidden again', async () => {
      user.otp_seed = 'STOREDSEED'
      await open()
      expectHidden()
      expect(field('otp_seed').placeholder).toBe('*************')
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
      expect(saves()).toEqual([])
      await submit()
      expect(sent().otp_seed).toBe(seedFixture.seed)
    })

    it('has a QR code while it is shown', async () => {
      user.otp_seed = 'STOREDSEED'
      user.otp_uri = 'otpauth://totp/alice@fw.example.com?secret=STOREDSEED&issuer=OPNsense'
      await open()
      const qr = () =>
        document.querySelector('img[alt="QR code of the OTP seed"]')?.getAttribute('src')
      expect(qr()).toBeUndefined()
      await click('Show seed')
      const png = btoa(String(user.otp_uri))
      expect(qr()).toBe(`data:image/png;base64,${png}`)
      await click('Download')
      expect(saveBase64).toHaveBeenCalledExactlyOnceWith(png, 'alice_otp.png')
      await click('Copy')
      expect(copyImage).toHaveBeenCalledExactlyOnceWith(png)
      await click('Hide seed')
      // Once it has collapsed.
      await vi.waitFor(() => expect(qr()).toBeUndefined())

      await type('name', 'bob smith')
      await click('Generate new seed')
      expect(qr()).toBe(
        `data:image/png;base64,${btoa(seedFixture.otp_uri_template.replace('|USER|', 'bob%20smith'))}`
      )
      // The firewall made no address for this one.
      await type('otp_seed', 'TYPED')
      await vi.waitFor(() => expect(qr()).toBeUndefined())
      await submit()
      expect(sent()).not.toHaveProperty('otp_uri')
    })

    describe('QR code', () => {
      const qrText = () => {
        const src = document
          .querySelector('img[alt="QR code of the OTP seed"]')
          ?.getAttribute('src')
        return src && atob(src.replace(/^.*,/, ''))
      }
      const hint = () => byId('user-tab-otp').textContent?.includes('Enter a username')

      it('has the edited name, as its file does', async () => {
        user.otp_seed = 'STOREDSEED'
        user.otp_uri = 'otpauth://totp/alice@fw.example.com?secret=STOREDSEED&issuer=OPNsense'
        await open()
        await type('name', 'bob')
        await click('Show seed')
        expect(qrText()).toBe('otpauth://totp/bob@fw.example.com?secret=STOREDSEED&issuer=OPNsense')
        vi.mocked(saveBase64).mockClear()
        await click('Download')
        expect(saveBase64).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'bob_otp.png')
      })

      it('waits for a username', async () => {
        await open('create')
        await type('name', '')
        await click('Generate new seed')
        expect(qrText()).toBeUndefined()
        expect(hint()).toBe(true)
        await type('name', 'bob')
        expect(qrText()).toBe(seedFixture.otp_uri_template.replace('|USER|', 'bob'))
        expect(hint()).toBe(false)
      })

      it('escapes the name and cleans the seed, which the firewall does not', async () => {
        user.name = '50%user@example.com'
        user.otp_seed = 'abcd efgh?2345'
        user.otp_uri =
          'otpauth://totp/50%user@example.com@fw.lan?secret=abcd efgh?2345&issuer=OPNsense'
        await open()
        await click('Show seed')
        expect(qrText()).toBe(
          'otpauth://totp/50%25user%40example.com@fw.lan?secret=ABCDEFGH2345&issuer=OPNsense'
        )
      })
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
    /** The trigger, not the confirmation's button of the same name (in the overlay container). */
    const trigger = () =>
      [...document.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === 'Remove user' && !b.closest('.v-overlay-container')
      )!
    async function ask() {
      trigger().click()
      await vi.waitFor(() => expect(trigger().getAttribute('aria-expanded')).toBe('true'), {
        timeout: 4000,
      })
    }
    beforeEach(() => void vi.mocked(postJson).mockResolvedValue({ result: 'deleted' }))
    /** The confirmation's own buttons: the label of the one that proceeds repeats the trigger's. */
    const popoverButton = (label: string) =>
      [...document.querySelector('.confirm-popover')!.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === label
      )!
    async function proceed() {
      popoverButton('Remove user').click()
      await flushPromises()
    }

    it('warns of a lockout and removes nothing until confirmed', async () => {
      const router = await open()
      await ask()
      expect(document.body.textContent).toContain('Remove "alice"?')
      expect(document.body.textContent).toContain('locks you out')
      expect(removals()).toEqual([])
      await proceed()
      expect(removals()).toEqual([['/auth/user/del/{uuids}', {}, { uuids: 'u1' }]])
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(list))
    })

    it('removes nothing when cancelled', async () => {
      await open()
      await ask()
      popoverButton('Cancel').click()
      await flushPromises()
      expect(removals()).toEqual([])
    })

    it('shows verbatim why the firewall refuses, and stays open', async () => {
      const message = 'Not allowed to remove logged in user alice'
      vi.mocked(postJson).mockRejectedValue(refusal(message))
      const router = await open()
      await ask()
      await proceed()
      expect(byId('user-tab-basic').querySelector('[role=alert]')?.textContent).toContain(message)
      expect(router.currentRoute.value.path).toBe(`${list}/edit/u1`)
    })

    it('has no note for a user that can be removed', async () => {
      await open()
      expect(byId('user-tab-basic').textContent).not.toContain('cannot be removed')
    })

    it('is disabled for a system user, and says why', async () => {
      user.scope = 'system'
      await open()
      expect(cards('basic')).toContain('Danger zone')
      const remove = button('Remove user')!
      expect(remove.hasAttribute('disabled')).toBe(true)
      expect(byId('user-tab-basic').textContent).toContain(
        'This user is defined by the system and cannot be removed.'
      )
    })
  })
})
