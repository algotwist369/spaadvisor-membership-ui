import axios from 'axios';

/**
 * A user-facing message for a caught error.
 * - API errors: the server's `message` if it sent one, otherwise `fallback`
 *   (never axios' technical text like "Request failed with status code 400").
 * - Errors thrown by our own code: their message.
 */
export const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error)) {
    const message = (error.response?.data as { message?: unknown } | undefined)?.message;
    return typeof message === 'string' && message ? message : fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
};
