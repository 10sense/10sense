import { chooseValue, chosenValue, isSelect } from '@/tests/select'
import { defineComponent, h, type Component } from 'vue'
import { vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useRecordForm, type RecordFormHandle } from '@/features/app/composables/useRecordForm'
import { getJson, postJson } from '@/lib/api'
import { verified } from '@/tests/saveButton'
import blankFixture from '@/tests/fixtures/settings/trust-ca-get.json'
import { newAuthorityModel } from '../../models'
import { useAuthoritiesStore } from '../../stores/authorities'

/** What the specs of the drawers of authorities (and later certificates) read and do in the DOM. */
export const query = <E extends Element>(selector: string) => document.querySelector<E>(selector)

export const queryAll = <E extends Element>(selector: string) => [
  ...document.querySelectorAll<E>(selector),
]

export const button = (label: string) =>
  queryAll<HTMLButtonElement>('button').find((b) => b.textContent?.trim() === label)

export const title = () => query('[role="dialog"] h2')?.textContent

export const cards = () =>
  queryAll('legend, .section-card > h2, .section-card > h3, .danger-zone > h2').map((el) =>
    el.textContent?.replace(/\s+/g, ' ').trim()
  )

/** Label and value of each field, found by the label. */
export const fields = () =>
  queryAll<HTMLLabelElement>('label').map((label) => [
    label.textContent?.trim(),
    valueOf(document.getElementById(label.htmlFor) as HTMLInputElement | null),
  ])
const valueOf = (control: HTMLInputElement | null) =>
  isSelect(control) ? chosenValue(control) : control?.value

export const labels = () => queryAll('label').map((label) => label.textContent?.trim())

export const info = () =>
  queryAll('dt').map((dt) => [dt.textContent, dt.nextElementSibling?.textContent])

/** Types the value into a field, or chooses it in a select field. */
export async function enter(id: string, value: string) {
  const field = query<HTMLInputElement | HTMLTextAreaElement>(`#${id}`)!
  if (isSelect(field)) return chooseValue(field, value)
  field.value = value
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}

/** Submits the form once the firewall has checked the last edit. */
export async function submit() {
  await verified()
  query('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await flushPromises()
}

/**
 * Mounts a part of the create drawer of authorities on a real form: the
 * creator opens on the captured blank record, and the part is given the form,
 * as the drawer does. `form` is the draft, for the spec to read; it is null
 * until the record has loaded, so the specs wait with `flushPromises`.
 *
 * The answer to the issuer's subject (`ca_info`) is `issuer`.
 */
export async function mountOnForm(component: Component, issuer: unknown = {}) {
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      structuredClone(path === '/trust/ca/get' ? blankFixture : issuer)
    )
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'ok' })
  const router = createRouter({ history: createMemoryHistory(), routes: [] })
  let form!: RecordFormHandle<typeof newAuthorityModel>
  const wrapper = mount(
    defineComponent({
      setup() {
        const { creator } = useAuthoritiesStore()
        form = useRecordForm({
          schema: newAuthorityModel,
          editor: creator,
          id: () => undefined,
          closeTo: '/settings/certificates/authorities',
          idPrefix: 'authority',
          textBase: 'settings.certificates.authorities',
        })
        return () => (form.draft ? h(component, { form }) : null)
      },
    }),
    { attachTo: document.body, global: { plugins: [createPinia(), router] } }
  )
  await flushPromises()
  return { wrapper, form }
}
