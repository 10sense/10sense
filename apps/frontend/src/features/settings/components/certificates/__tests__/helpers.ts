import { chooseValue, chosenValue, isSelect } from '@/tests/select'
import { defineComponent, h, reactive, type Component } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createBootstrap } from 'bootstrap-vue-next'
import type { AuthorityNewForm } from '../../../stores/certificates/authorities'

/** What the specs of the drawers of authorities (and later certificates) read and do in the DOM. */
export const query = <E extends Element>(selector: string) => document.querySelector<E>(selector)

export const queryAll = <E extends Element>(selector: string) => [
  ...document.querySelectorAll<E>(selector),
]

export const button = (label: string) =>
  queryAll<HTMLButtonElement>('button').find((b) => b.textContent?.trim() === label)

export const title = () => query('.offcanvas-title')?.textContent

export const cards = () =>
  queryAll('legend, section > h2').map((el) => el.textContent?.replace(/\s+/g, ' ').trim())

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

export async function submit() {
  query('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await flushPromises()
}

/** A form as the firewall's defaults fill it, for a method component on its own. */
export const newForm = (): AuthorityNewForm => ({
  action: 'internal',
  descr: '',
  key_type: '2048',
  digest: 'sha256',
  caref: '',
  lifetime: '825',
  country: 'NL',
  state: '',
  city: '',
  organization: '',
  organizationalunit: '',
  email: '',
  commonname: '',
  ocsp_uri: '',
  crt_payload: '',
  prv_payload: '',
})

export const options = {
  action: [],
  key_type: [
    { value: '2048', label: 'RSA-2048' },
    { value: 'prime256v1', label: 'Elliptic Curve prime256v1' },
  ],
  digest: [
    { value: 'sha256', label: 'SHA256' },
    { value: 'sha384', label: 'SHA384' },
  ],
  caref: [
    { value: '', label: 'self-signed' },
    { value: 'lab', label: 'Lab CA' },
    { value: 'other', label: 'Other CA' },
  ],
  country: [
    { value: 'DE', label: 'Germany' },
    { value: 'NL', label: 'Netherlands' },
  ],
}

/**
 * Mounts a method component on a form that it edits in place, as the drawer's
 * draft is. The form is returned for the spec to read.
 */
export function mountOnForm(
  component: Component,
  props: Record<string, unknown> = {},
  form = reactive(newForm())
) {
  const wrapper = mount(
    defineComponent({ render: () => h(component, { modelValue: form, ...props }) }),
    { attachTo: document.body, global: { plugins: [createPinia(), createBootstrap()] } }
  )
  return { wrapper, form }
}
