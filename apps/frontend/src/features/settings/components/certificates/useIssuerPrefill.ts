import { watch, type Ref } from 'vue'
import type { Option } from '@shared/zod/common.dto'
import type { IssuedForm, IssuerPrefill } from '../../stores/certificates/subject'

export interface IssuerPrefillOptions {
  /** The form being edited: its `caref` is watched, and the subject filled in. */
  form: Ref<IssuedForm>
  /** What the firewall knows of an issuer: a store's `issuerSubject`. */
  fetch(caref: string): Promise<IssuerPrefill>
  /** The countries of the select: a code that is not one of them is left out. */
  countries(): Option[]
}

/**
 * When the user chooses another issuer, fills in the subject from that
 * authority, as upstream's page does. Whatever was typed in those fields is
 * replaced; the common name is not among them, as an issued certificate with its
 * issuer's name would be taken for it.
 *
 * Not on opening the form: the issuer starts as it was. An answer that arrives
 * after another choice, or after the component has gone, is dropped.
 */
export function useIssuerPrefill({ form, fetch, countries }: IssuerPrefillOptions) {
  watch(
    () => form.value.caref,
    async (caref, _, onCleanup) => {
      let isStale = false
      onCleanup(() => (isStale = true))
      const { country, ...rest } = await fetch(caref)
      if (isStale) return
      Object.assign(form.value, rest)
      if (country && countries().some((option) => option.value === country))
        form.value.country = country
    }
  )
}
