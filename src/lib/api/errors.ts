/** Feil fra det åpne API-et. Tekstene er på engelsk, siden de leses av kundens utviklere. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const notFound = (what: string) => new ApiError(404, "not_found", `${what} not found.`);
export const invalid = (message: string, details?: unknown) => new ApiError(422, "invalid_request", message, details);
export const conflict = (code: string, message: string) => new ApiError(409, code, message);
