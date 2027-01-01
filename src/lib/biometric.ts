/**
 * Fingerprint / face unlock for the app lock. The web app has none; the phone app swaps this
 * file for src/spa/biometric.ts (Android's own prompt).
 */
export async function biometricAvailable(): Promise<boolean> {
  return false;
}

export async function biometricUnlock(_title: string): Promise<boolean> {
  return false;
}
