/** Build-time configuration. Only public values belong here: VITE_* ends up in the bundle. */
export const config = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1',
  supportEmail: ((import.meta.env.VITE_SUPPORT_EMAIL as string | undefined) || '').trim(),
};
