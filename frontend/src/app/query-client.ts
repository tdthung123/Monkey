import { QueryClient } from '@tanstack/react-query';

import type { ApiError } from '@/services/api/errors';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Retry only transient failures; a 4xx will not fix itself.
        retry: (count, error) => {
          const status = (error as ApiError).status ?? 0;
          return count < 2 && (status === 0 || status >= 500);
        },
      },
    },
  });
}
