/** Thrown by route handlers. Kept out of the server-only auth module so tests can call the same checks. */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
