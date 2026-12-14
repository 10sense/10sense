import { i18next } from '@shared/i18n'
import { looseT, renderMessage, type Message } from '@shared/i18n/message'

/** A message (or list) as the user would read it, in the active language. */
export function rendered(message: Message | Message[] | null | undefined): string {
  return renderMessage(message, looseT(i18next.t.bind(i18next)))
}

/**
 * Asymmetric matcher: the actual value is a message (or list) that renders as
 * `expected`. Keeps assertions on the English text, which also checks that the
 * catalog says what the old inline strings said.
 */
export function rendersAs(expected: string) {
  return {
    asymmetricMatch: (actual: unknown) =>
      rendered(actual as Message | Message[] | null | undefined) === expected,
    toString: () => 'RendersAs',
    getExpectedType: () => 'string',
    toAsymmetricMatcher: () => `RendersAs<${expected}>`,
  }
}
