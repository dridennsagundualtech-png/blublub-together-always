/**
 * PHONE BUILD ONLY — the app's own Android code (android/app/src/main/java/com/blublub/app/):
 * the home-screen widgets, opening the screen a widget points at, and a shortcut to the
 * notification settings.
 */
import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";

export interface BlublubNativePlugin {
  /** Opens Android's notification settings for BLUBLUB (to turn on what was turned off). */
  openNotificationSettings(): Promise<void>;
  /** Saves what the home-screen widgets show (JSON, see src/lib/widget-data.ts) and redraws them. */
  updateWidgets(options: { data: string }): Promise<void>;
  /** Starts the background check for partner messages and letters (about every 15 minutes). */
  alertsStart(options: { url: string; anonKey: string; key: string }): Promise<void>;
  /** Stops it and forgets the alert key. */
  alertsStop(): Promise<void>;
  /** Whether this phone can unlock with a fingerprint or face (set up and allowed). */
  biometricAvailable(): Promise<{ available: boolean }>;
  /** Asks for a fingerprint or face; ok is false when cancelled or not recognised. */
  biometricAuth(options: { title: string }): Promise<{ ok: boolean }>;
  /** Starts saving a file to Downloads/BLUBLUB; the content follows in pieces (saveChunk). */
  saveStart(options: { name: string; mime: string }): Promise<{ id: string }>;
  saveChunk(options: { id: string; base64: string }): Promise<void>;
  /** Finishes the file (or throws it away with cancel) and says where it is. */
  saveFinish(options: { id: string; cancel?: boolean }): Promise<{ where: string }>;
  /** A widget was tapped: `route` is the screen to open (also when the tap started the app). */
  addListener(
    eventName: "openRoute",
    listener: (event: { route: string }) => void,
  ): Promise<PluginListenerHandle>;
}

export const BlublubNative = registerPlugin<BlublubNativePlugin>("BlublubNative");
