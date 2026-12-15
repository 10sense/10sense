import { watch } from 'vue'
import type { Option } from '@shared/zod/common.dto'
import type { IssuerPrefill } from '../stores/subject'

/** The part of a form that `useIssuerPrefill` reads and fills in (`useRecordForm`). */
export interface IssuerPrefillForm {
  readonly draft: { caref: string } | null
  options(key: 'country'): Option[]
  set(
    key: 'country' | 'state' | 'city' | 'organization' | 'email' | 'ocsp_uri',
    value: string
  ): void
}

/**
 * When the user chooses another issuer, fills in the subject from that
 * authority, as upstream's page does. `fetch` is what the firewall knows of an
 * issuer: a store's `issuerSubject`. Whatever was typed in those fields is
 * replaced; the common name is not among them, as an issued certificate with its
 * issuer's name would be taken for it.
 *
 * Not on opening the form: the issuer starts as it was. An answer that arrives
 * after another choice, or after the component has gone, is dropped.
 */
export function useIssuerPrefill(
  form: IssuerPrefillForm,
  fetch: (caref: string) => Promise<IssuerPrefill>
) {
  watch(
    () => form.draft?.caref,
    async (caref, before, onCleanup) => {
      if (caref === undefined || before === undefined) return
      let isStale = false
      onCleanup(() => (isStale = true))
      const { country, ...rest } = await fetch(caref)
      if (isStale) return
      for (const [key, value] of Object.entries(rest)) form.set(key as keyof typeof rest, value)
      if (country && form.options('country').some((option) => option.value === country))
        form.set('country', country)
    }
  )
}
