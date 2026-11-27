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
  /** A widget was tapped: `route` is the screen to open (also when the tap started the app). */
  addListener(
    eventName: "openRoute",
    listener: (event: { route: string }) => void,
  ): Promise<PluginListenerHandle>;
}

export const BlublubNative = registerPlugin<BlublubNativePlugin>("BlublubNative");
