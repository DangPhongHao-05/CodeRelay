import { HttpErrorResponse } from '@angular/common/http';

export class HttpError extends Error {
  readonly status: number;
  readonly data: unknown;

  constructor(status: number, message: string, data: unknown = null) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.data = data;
  }
}

export function extractErrorMessage(err: unknown, fallback = 'Đã xảy ra lỗi, vui lòng thử lại.'): string {
  if (err instanceof HttpError) {
    return err.message || fallback;
  }

  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (
      typeof body === 'object' &&
      body !== null &&
      'message' in body &&
      typeof (body as Record<string, unknown>)['message'] === 'string'
    ) {
      return (body as Record<string, unknown>)['message'] as string;
    }
    if (typeof body === 'string' && body.trim()) {
      return body;
    }
    return err.statusText ? `HTTP ${err.status}: ${err.statusText}` : fallback;
  }

  if (err instanceof Error && err.message) {
    return err.message;
  }

  return fallback;
}
