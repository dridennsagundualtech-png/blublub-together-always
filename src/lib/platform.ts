/**
 * Which build of the app this is.
 *
 * The web app (Lovable hosting) uses this file. The phone build swaps in src/spa/platform.ts
 * instead (see vite.config.spa.ts), where PHONE_APP is true. Use it only for differences that
 * really depend on running as the phone app, such as bundled fonts.
 */
export const PHONE_APP: boolean = false;
