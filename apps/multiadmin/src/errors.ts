import type { ApiError, ErrorCode } from '@shared/zod/multiadmin/instance.dto'

// English messages for API clients. The frontend translates `code` itself,
// except for proxy errors, which reach existing pages through `errorMessage`.
const messages: Record<ErrorCode, string> = {
  required: 'This field is required.',
  url_invalid: 'Enter an address such as https://10.0.0.1.',
  name_taken: 'This name is already in use.',
  url_taken: 'This address is already in use.',
  url_redirects: 'The address redirects somewhere else.',
  login_rejected: 'The firewall refused the login page.',
  not_opnsense: 'No OPNsense login page was found at this address.',
  invalid_credentials: 'The firewall rejected the username or password.',
  csrf_failed: 'The firewall rejected the login form.',
  password_change_required: 'The user must change their password on the firewall first.',
  key_denied: 'This user is not allowed to create API keys.',
  key_issue_failed: 'The firewall did not create an API key.',
  key_rejected: 'The firewall rejected the API key.',
  key_orphaned:
    'A new API key was created, but the instance was not saved. The key is still on the firewall.',
  firewall_unreachable: 'The firewall could not be reached.',
  instance_required: 'Select a firewall instance.',
  instance_disabled: 'This firewall instance is disabled.',
  instance_not_found: 'This firewall instance does not exist.',
  forbidden: 'This request is not allowed.',
  internal: 'Something went wrong in the multi-admin backend.',
}

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    readonly extra: { field?: string; detail?: string } = {}
  ) {
    super(code)
    this.name = 'AppError'
  }

  toBody(): ApiError {
    return { code: this.code, errorMessage: messages[this.code], ...this.extra }
  }
}
