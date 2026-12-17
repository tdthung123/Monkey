import type { DataSufficiency } from '@/services/api/types';

export const recommendationKey = (childId: string) => ['parent', 'recommendations', childId];

export const SUFFICIENCY_TONE: Record<DataSufficiency, 'neutral' | 'info' | 'success'> = {
  low: 'neutral',
  medium: 'info',
  high: 'success',
};
