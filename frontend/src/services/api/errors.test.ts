import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';

import { ApiError, toApiError } from './errors';

function axiosError(status: number | null, data?: unknown, code?: string) {
  const config = { headers: new AxiosHeaders() };
  const response =
    status === null
      ? undefined
      : { status, statusText: '', data, headers: { 'x-request-id': 'hdr-1' }, config };
  return new AxiosError('failed', code, config, null, response as never);
}

describe('toApiError', () => {
  it('reads the uniform backend error body', () => {
    const error = toApiError(
      axiosError(400, {
        error: {
          code: 'validation_error',
          message: 'Dữ liệu không hợp lệ.',
          details: { email: ['Email đã được dùng.'], non_field_errors: ['Lỗi chung.'] },
          request_id: 'req-1',
        },
      }),
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.code).toBe('validation_error');
    expect(error.message).toBe('Dữ liệu không hợp lệ.');
    expect(error.requestId).toBe('req-1');
    expect(error.fieldErrors()).toEqual({ email: 'Email đã được dùng.' });
    expect(error.nonFieldMessages()).toEqual(['Lỗi chung.']);
  });

  it('exposes details.reason for conflicts', () => {
    const error = toApiError(
      axiosError(409, {
        error: { code: 'conflict', message: 'x', details: { reason: 'pin_required' } },
      }),
    );
    expect(error.reason).toBe('pin_required');
    expect(error.fieldErrors()).toEqual({});
  });

  it('maps a network failure to a friendly message', () => {
    const error = toApiError(axiosError(null, undefined, 'ERR_NETWORK'));
    expect(error.status).toBe(0);
    expect(error.code).toBe('network_error');
    expect(error.message).toMatch(/kết nối/);
  });

  it('maps a timeout', () => {
    expect(toApiError(axiosError(null, undefined, 'ECONNABORTED')).code).toBe('timeout');
  });

  it('falls back on the status when the body is not the API format (proxy error page)', () => {
    const error = toApiError(axiosError(502, '<html>Bad gateway</html>'));
    expect(error.code).toBe('server_error');
    expect(error.requestId).toBe('hdr-1');
    expect(toApiError(axiosError(503, '')).code).toBe('maintenance');
  });

  it('wraps unknown errors', () => {
    expect(toApiError(new Error('boom')).code).toBe('client_error');
  });
});
