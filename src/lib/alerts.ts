/**
 * Message alerts while the app is closed (phone app only). The web app has none: this file is
 * swapped for src/spa/alerts.ts in the phone build.
 */
export async function startAlerts(_userId: string, _today: string): Promise<void> {}

/** Signing out: this phone stops checking and is forgotten. */
export async function stopAlerts(): Promise<void> {}
