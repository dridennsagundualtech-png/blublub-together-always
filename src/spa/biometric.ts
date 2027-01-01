/**
 * PHONE BUILD ONLY — stands in for src/lib/biometric.ts: Android's own fingerprint / face
 * prompt, through the app's Android code (BlublubNative.biometricAvailable / biometricAuth).
 */
import { BlublubNative } from "@/spa/native";

export async function biometricAvailable(): Promise<boolean> {
  try {
    return (await BlublubNative.biometricAvailable()).available;
  } catch {
    return false;
  }
}

export async function biometricUnlock(title: string): Promise<boolean> {
  try {
    return (await BlublubNative.biometricAuth({ title })).ok;
  } catch {
    return false;
  }
}
