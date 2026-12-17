/** Build-time configuration. Only public values belong here: VITE_* ends up in the bundle. */

/** Public support mailbox provided by the project owner (17/12/2026). Shown on the FAQ /
 * contact page (S-06); a deployment can override it with VITE_SUPPORT_EMAIL. */
const DEFAULT_SUPPORT_EMAIL = 'tranhung230904@gmail.com';

export const config = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1',
  supportEmail: (
    (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined) || DEFAULT_SUPPORT_EMAIL
  ).trim(),
};
