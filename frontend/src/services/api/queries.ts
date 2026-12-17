import { parentApi, publicApi, teacherApi } from './endpoints';

// Query definitions shared by several screens (same key = shared cache).
export const policiesQuery = {
  queryKey: ['public', 'policies'],
  queryFn: publicApi.policies,
} as const;
export const childrenQuery = {
  queryKey: ['parent', 'children'],
  queryFn: parentApi.children,
} as const;
export const teacherProfileQuery = {
  queryKey: ['teacher', 'profile'],
  queryFn: teacherApi.profile,
} as const;
