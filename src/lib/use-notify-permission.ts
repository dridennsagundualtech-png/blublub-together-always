import { useCallback, useEffect, useState } from "react";
import { askNotificationPermission, getNotificationPermission } from "@/lib/notify";
import type { NotifyPermission } from "@/lib/notify-types";

const CHANGED = "blublub:notify-permission";

/**
 * Whether notifications are allowed on this device, kept fresh: re-checked when the app comes back
 * to the front (people change it in the phone's settings) and after asking. `null` while checking.
 */
export function useNotificationPermission() {
  const [permission, setPermission] = useState<NotifyPermission | null>(null);
  const refresh = useCallback(() => {
    void getNotificationPermission().then(setPermission);
  }, []);
  useEffect(() => {
    refresh();
    const onFront = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onFront);
    window.addEventListener(CHANGED, refresh);
    return () => {
      document.removeEventListener("visibilitychange", onFront);
      window.removeEventListener(CHANGED, refresh);
    };
  }, [refresh]);
  const ask = useCallback(async () => {
    const result = await askNotificationPermission();
    setPermission(result);
    window.dispatchEvent(new Event(CHANGED));
    return result;
  }, []);
  return { permission, ask, refresh };
}
