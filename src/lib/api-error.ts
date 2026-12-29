export type EmailDeliveryOutcome = 'failed' | 'unknown' | 'disabled'

export type EmailFailureDetails = {
  outcome: EmailDeliveryOutcome
  invitationId?: string
  invitationStatus?: string
  provider?: string
}

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly details?: string[]
  readonly retryAfterSeconds?: number
  readonly emailFailure?: EmailFailureDetails

  constructor(
    message: string,
    status: number,
    code?: string,
    details?: string[],
    retryAfterSeconds?: number,
    emailFailure?: EmailFailureDetails,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
    this.retryAfterSeconds = retryAfterSeconds
    this.emailFailure = emailFailure
  }
}
