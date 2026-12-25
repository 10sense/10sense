import { recordToasts } from '@/tests/toasts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import defaultItem from '@/tests/fixtures/settings/core-tunables-get_item.json'
import configuredItem from '@/tests/fixtures/settings/core-tunables-configured-get_item.handmade.json'
import rows from '@/tests/fixtures/settings/core-tunables-configured-search_item.handmade.json'
import { INVALID_HINT, saveHint, verified } from '@/tests/saveButton'
import TunableEditor from '../TunableEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

const list = '/settings/hardware/tunables'
const configured = `${list}/edit/3a8f2f0e-6d1c-4b0e-9a55-0f6a2f7c1b11`
const systemDefault = `${list}/edit/0add3c58db981d0d24d5d4ab322e3695`
const create = `${list}/create`

const isCheck = (path: unknown) => String(path).startsWith('/tensense/model/')
/** The requests that save or remove; the live checks post too. */
const calls = () => vi.mocked(postJson).mock.calls.filter(([path]) => !isCheck(path))

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson).mockReset().mockResolvedValue(configuredItem)
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => (isCheck(path) ? { result: 'ok' } : { result: 'saved' }))
  vi.mocked(postSearch).mockReset().mockResolvedValue(rows)
})

async function open(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: list, component: { template: '<div />' } },
      { path: create, component: TunableEditor },
      { path: `${list}/edit/:id`, component: TunableEditor, props: true },
    ],
  })
  await router.push(path)
  mount(RouterView, {
    attachTo: document.body,
    global: {
      plugins: [createPinia(), router],
      // The confirmation menu opens in the real transition.
      stubs: { transition: false },
    },
  })
  await flushPromises()
  return { path: () => router.currentRoute.value.path }
}

const query = <E extends Element>(selector: string) => document.querySelector<E>(selector)
const button = (label: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)
const title = () => query('.route-drawer h2')?.textContent
const cards = () =>
  [...document.querySelectorAll('.section-card > h2, .section-card > h3, .danger-zone > h2')].map(
    (el) => el.textContent?.replace(/\s+/g, ' ').trim()
  )

/** Label and value of each field, found by the label. */
const fields = () =>
  [...document.querySelectorAll('label')].map((label) => [
    label.textContent?.trim(),
    (document.getElementById(label.htmlFor) as HTMLInputElement | null)?.value,
  ])
const info = () =>
  [...document.querySelectorAll('dt')].map((dt) => [
    dt.textContent,
    dt.nextElementSibling?.textContent,
  ])

async function type(id: string, value: string) {
  const input = query<HTMLInputElement>(`#${id}`)!
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}

/** Submits the form once the firewall has checked the last edit. */
async function submit() {
  await verified()
  query('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await flushPromises()
}

/** The confirmation's own buttons: the one that proceeds reads as the one that asks. */
const popoverButton = (label: string) =>
  [...query('.confirm-popover')!.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === label
  )!

/** Opens the confirmation of "Remove tunable". */
async function askToRemove() {
  button('Remove tunable')!.click()
  await vi.waitFor(() => expect(document.activeElement?.textContent?.trim()).toBe('Cancel'), 5000)
}

describe('TunableEditor of a configured tunable', () => {
  it('shows its read-only values and its fields', async () => {
    await open(configured)
    expect(title()).toBe('net.inet.tcp.tso')
    expect(cards()).toEqual(['Tunable', 'Danger zone'])
    expect(info()).toEqual([
      ['Type', 'runtime'],
      ['Default', '1'],
    ])
    expect(fields()).toEqual([
      ['Tunable', 'net.inet.tcp.tso'],
      ['Value', '0'],
      ['Description', 'TCP Offload Engine'],
    ])
  })

  it('saves the fields and closes', async () => {
    const { path } = await open(configured)
    await type('tunable-value', '1')
    await submit()
    expect(calls()).toEqual([
      [
        '/core/tunables/set_item/{uuid}',
        { sysctl: { tunable: 'net.inet.tcp.tso', value: '1', descr: 'TCP Offload Engine' } },
        { uuid: '3a8f2f0e-6d1c-4b0e-9a55-0f6a2f7c1b11' },
      ],
    ])
    expect(path()).toBe(list)
  })

  it('ties a rejected field to its message, announces it and stays open', async () => {
    const message = 'Text may not contain spaces or tabs.'
    // The check passes; only the save is refused.
    vi.mocked(postJson).mockImplementation(async (path) =>
      isCheck(path)
        ? { result: 'ok' }
        : { result: 'failed', validations: { 'sysctl.tunable': message } }
    )
    const { path } = await open(configured)
    await type('tunable-tunable', 'a b')
    await submit()
    expect(calls()).toHaveLength(1)

    const input = query('#tunable-tunable')!
    expect(input.getAttribute('aria-invalid')).toBe('true')
    const describedBy = input.getAttribute('aria-describedby') ?? ''
    await vi.waitFor(() =>
      expect(document.getElementById(describedBy)?.textContent?.trim()).toBe(message)
    )
    expect(path()).toBe(configured)
  })

  it('removes nothing until that is confirmed', async () => {
    const { path } = await open(configured)
    await askToRemove()
    const popover = query('.confirm-popover')!.textContent
    expect(popover).toContain('Remove "net.inet.tcp.tso"?')
    expect(popover).toContain(
      'A runtime tunable with a system default returns to it after Apply changes. Any other tunable keeps its current value until the firewall restarts. This cannot be undone.'
    )
    ;(document.activeElement as HTMLElement).click()
    await flushPromises()
    expect(calls()).toEqual([])
    expect(path()).toBe(configured)
  })

  it('asks to remove a tunable without a name as the list shows it', async () => {
    vi.mocked(getJson).mockResolvedValue({ sysctl: { ...configuredItem.sysctl, tunable: '' } })
    await open(configured)
    await askToRemove()
    expect(query('.confirm-popover')!.textContent).toContain('Remove "–"?')
  })

  it('removes the tunable once confirmed, and closes', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    const { path } = await open(configured)
    await askToRemove()
    popoverButton('Remove tunable').click()
    await flushPromises()
    expect(calls()).toEqual([
      ['/core/tunables/del_item/{uuid}', {}, { uuid: '3a8f2f0e-6d1c-4b0e-9a55-0f6a2f7c1b11' }],
    ])
    expect(path()).toBe(list)
  })

  it('says that it could not be removed, and stays open', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'not found' })
    const { path } = await open(configured)
    await askToRemove()
    popoverButton('Remove tunable').click()
    await flushPromises()
    expect(query('.danger-zone [role=alert]')?.textContent).toContain(
      'Could not remove the tunable "net.inet.tcp.tso".'
    )
    expect(path()).toBe(configured)
  })
})

describe('TunableEditor of a system default', () => {
  beforeEach(() => void vi.mocked(getJson).mockResolvedValue(defaultItem))

  it('shows Remove disabled, and says why', async () => {
    await open(systemDefault)
    expect(title()).toBe('net.inet.tcp.drop_synfin')
    expect(cards()).toEqual(['Tunable', 'Danger zone'])
    const remove = button('Remove tunable')!
    expect(remove.hasAttribute('disabled')).toBe(true)
    expect(query('.route-drawer')?.textContent).toContain(
      'This is a system default. Saving it stores your value as a new entry; there is nothing to remove.'
    )

    remove.click()
    await flushPromises()
    expect(query('.confirm-popover')).toBeNull()
    expect(calls()).toEqual([])
  })

  it('can be saved', async () => {
    const { path } = await open(systemDefault)
    await type('tunable-value', '0')
    await submit()
    expect(calls()).toEqual([
      [
        '/core/tunables/set_item/{uuid}',
        {
          sysctl: {
            tunable: 'net.inet.tcp.drop_synfin',
            value: '0',
            descr: 'Drop TCP packets with SYN+FIN set',
          },
        },
        { uuid: '0add3c58db981d0d24d5d4ab322e3695' },
      ],
    ])
    expect(path()).toBe(list)
  })
})

describe('TunableEditor live check', () => {
  it('has the firewall check the fields as they are edited, and holds Save while one is wrong', async () => {
    await open(configured)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'sysctl.tunable': 'Text may not contain spaces or tabs.' },
    })
    await type('tunable-tunable', 'a b')
    // The rule's own message shows first, then the firewall's.
    await vi.waitFor(() =>
      expect(query('#tunable-tunable-error')?.textContent?.trim()).toBe(
        'Text may not contain spaces or tabs.'
      )
    )
    expect(query('#tunable-tunable')!.getAttribute('aria-invalid')).toBe('true')
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { sysctl: { tunable: 'a b', value: '0', descr: 'TCP Offload Engine' } },
      {
        module: 'core',
        controller: 'tunables',
        path: 'item',
        uuid: '3a8f2f0e-6d1c-4b0e-9a55-0f6a2f7c1b11',
      }
    )
    expect(calls()).toEqual([])
    expect(saveHint()).toBe(INVALID_HINT)
  })
})

describe('TunableEditor of a new tunable', () => {
  beforeEach(
    () =>
      void vi.mocked(getJson).mockResolvedValue({
        sysctl: { tunable: '', value: '', descr: '', default_value: '', type: '' },
      })
  )

  it('shows the empty fields alone', async () => {
    await open(create)
    expect(title()).toBe('Add tunable')
    expect(cards()).toEqual(['Tunable'])
    expect(info()).toEqual([])
    expect(fields()).toEqual([
      ['Tunable', ''],
      ['Value', ''],
      ['Description', ''],
    ])
  })

  it('adds the tunable and closes', async () => {
    const { path } = await open(create)
    await type('tunable-tunable', 'kern.maxproc')
    await type('tunable-value', '1000')
    await submit()
    expect(calls()).toEqual([
      [
        '/core/tunables/add_item',
        {
          sysctl: { tunable: 'kern.maxproc', value: '1000', descr: '' },
        },
      ],
    ])
    expect(path()).toBe(list)
  })
})

it('says why a tunable could not be loaded, and has nothing to save', async () => {
  const { errors } = recordToasts()
  vi.mocked(getJson).mockRejectedValue(new Error('down'))
  await open(configured)
  // Inline in the drawer, not as a toast.
  expect(errors()).toEqual([])
  const alert = [...document.querySelectorAll('.route-drawer [role=alert]')].find((el) =>
    el.textContent?.includes('Could not load the tunable.')
  )
  expect(alert).toBeDefined()
  expect([...alert!.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
    'Retry',
  ])
  expect(button('Save')).toBeUndefined()
})
