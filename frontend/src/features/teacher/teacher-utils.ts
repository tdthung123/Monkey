import { useQuery } from '@tanstack/react-query';

import { teacherApi } from '@/services/api/endpoints';

export const membersKey = (classroomId: string) => ['teacher', 'members', classroomId];
export const assignmentsKey = (classroomId: string) => ['teacher', 'assignments', classroomId];

export function useClassroom(classroomId: string) {
  return useQuery({
    queryKey: ['teacher', 'classroom', classroomId],
    queryFn: () => teacherApi.classroom(classroomId),
  });
}

/** Current school year, e.g. "2026-2027" (a Vietnamese school year starts in September). */
export function currentSchoolYear(today = new Date()): string {
  const start = today.getMonth() >= 7 ? today.getFullYear() : today.getFullYear() - 1;
  return `${start}-${start + 1}`;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Splits pasted text (commas, semicolons, spaces, new lines) into unique emails. */
export function parseEmails(text: string): { valid: string[]; invalid: string[] } {
  const parts = text
    .split(/[\s,;]+/)
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  const unique = [...new Set(parts)];
  return {
    valid: unique.filter((e) => EMAIL.test(e)),
    invalid: unique.filter((e) => !EMAIL.test(e)),
  };
}
