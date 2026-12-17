import { isAxiosError } from 'axios';

import i18n from '@/i18n';

/** Backend error body (doc 09 §9.7): {"error": {code, message, details, request_id}}. */
interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
    request_id?: string | null;
  };
}

function isErrorBody(data: unknown): data is ErrorBody {
  if (typeof data !== 'object' || data === null || !('error' in data)) return false;
  const error = (data as { error: unknown }).error;
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { code?: unknown }).code === 'string' &&
    typeof (error as { message?: unknown }).message === 'string'
  );
}

const NON_FIELD_KEYS = new Set(['non_field_errors', 'detail', 'reason']);

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Record<string, unknown>;
  readonly requestId: string | null;

  constructor(opts: {
    status: number;
    code: string;
    message: string;
    details?: Record<string, unknown>;
    requestId?: string | null;
  }) {
    super(opts.message);
    this.name = 'ApiError';
    this.status = opts.status;
    this.code = opts.code;
    this.details = opts.details ?? {};
    this.requestId = opts.requestId ?? null;
  }

  /** Machine-readable sub-reason, e.g. "pin_required" or "child_mode_active". */
  get reason(): string | undefined {
    const reason = this.details.reason;
    return typeof reason === 'string' ? reason : undefined;
  }

  /** First message for every field in `details` (validation errors). */
  fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(this.details)) {
      if (NON_FIELD_KEYS.has(key)) continue;
      const first = Array.isArray(value) ? value[0] : value;
      if (typeof first === 'string') out[key] = first;
    }
    return out;
  }

  /** Messages that do not belong to a single form field. */
  nonFieldMessages(): string[] {
    const value = this.details.non_field_errors;
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  }
}

function fallbackForStatus(status: number): { code: string; message: string } {
  if (status === 401) return { code: 'not_authenticated', message: i18n.t('errors.unauthorized') };
  if (status === 403) return { code: 'permission_denied', message: i18n.t('errors.forbidden') };
  if (status === 404) return { code: 'not_found', message: i18n.t('errors.notFound') };
  if (status === 429) return { code: 'rate_limited', message: i18n.t('errors.rateLimited') };
  if (status === 503) return { code: 'maintenance', message: i18n.t('errors.maintenance') };
  if (status >= 500) return { code: 'server_error', message: i18n.t('errors.server') };
  return { code: 'error', message: i18n.t('errors.generic') };
}

/** Normalise anything thrown by axios (or our code) into an ApiError. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (isAxiosError(error)) {
    const response = error.response;
    if (!response) {
      const timeout = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
      return new ApiError({
        status: 0,
        code: timeout ? 'timeout' : 'network_error',
        message: i18n.t(timeout ? 'errors.timeout' : 'errors.network'),
      });
    }
    if (isErrorBody(response.data)) {
      const body = response.data.error;
      return new ApiError({
        status: response.status,
        code: body.code,
        message: body.message,
        details: body.details,
        requestId: body.request_id ?? response.headers['x-request-id'] ?? null,
      });
    }
    return new ApiError({
      status: response.status,
      ...fallbackForStatus(response.status),
      requestId: (response.headers['x-request-id'] as string | undefined) ?? null,
    });
  }
  return new ApiError({ status: 0, code: 'client_error', message: i18n.t('errors.generic') });
}
