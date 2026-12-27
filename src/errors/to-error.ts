import { isError } from '../guards/is-error.js';

/**
 * Returns `thrown` if it is an `Error`, otherwise an `Error` that wraps it as
 * its `cause`. Anything can be thrown or used to reject a promise, but error
 * events promise their listeners an `Error`. Uses a fallback message if the
 * value cannot be inspected or converted to a string.
 *
 * @param thrown - The value that was thrown or rejected with.
 * @returns `thrown` itself when it is an `Error`, otherwise a wrapping `Error`.
 */
export function toError(thrown: unknown): Error {
  try {
    if (isError(thrown)) return thrown;
    return new Error(String(thrown), { cause: thrown });
  } catch {
    return new Error('Could not convert thrown value to an error message', {
      cause: thrown,
    });
  }
}
