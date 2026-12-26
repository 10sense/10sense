import { isAxiosError } from 'axios'
import type { ParseKeys } from 'i18next'
import { msg, type Message } from '@shared/i18n/message'
import { ErrorSchema, type ErrorCode } from '@shared/zod/multiadmin/instance.dto'

// The multi-admin backend answers with a code; the text comes from the catalog.

/** Catalog key of a backend error code. i18nCoverage.spec.ts checks them. */
export const errorKey = (code: ErrorCode) => `multiadmin.errors.${code}` as ParseKeys

export const codeMessage = (code: ErrorCode, detail = ''): Message =>
  msg(errorKey(code), { detail })

/** The backend's error body, if that is why the call failed. */
export function apiError(error: unknown) {
  return ErrorSchema.safeParse(isAxiosError(error) ? error.response?.data : undefined).data
}

/**
 * `what` failed, followed by the reason when the backend gave one. Never a refusal
 * (`isRefusal`): the backend's own 403 is about the request, not a privilege.
 */
export function multiadminFailure(error: unknown, what: Message): Message[] {
  const body = apiError(error)
  return body ? [what, codeMessage(body.code, body.detail)] : [what]
}
