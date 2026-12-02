/** The one error type every service throws. `code` lets the UI react; `message` is safe to show. */
export class ServiceError extends Error {
  code: string
  constructor(message: string, code = 'error') {
    super(message)
    this.name = 'ServiceError'
    this.code = code
  }
}
