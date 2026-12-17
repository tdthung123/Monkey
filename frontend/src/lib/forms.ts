import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import { toApiError } from '@/services/api/errors';

/**
 * Put backend validation messages on the matching form fields. Returns the message to show
 * above the form for whatever does not belong to a known field (or null if nothing is left).
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: ReadonlyArray<Path<T>>,
  aliases: Partial<Record<string, Path<T>>> = {},
): string | null {
  const apiError = toApiError(error);
  const leftovers = [...apiError.nonFieldMessages()];
  let matched = false;
  for (const [key, message] of Object.entries(apiError.fieldErrors())) {
    const target = aliases[key] ?? (fields.includes(key as Path<T>) ? (key as Path<T>) : null);
    if (target) {
      setError(target, { type: 'server', message }, { shouldFocus: !matched });
      matched = true;
    } else {
      leftovers.push(message);
    }
  }
  if (matched) return leftovers[0] ?? null;
  return leftovers[0] ?? apiError.message;
}
