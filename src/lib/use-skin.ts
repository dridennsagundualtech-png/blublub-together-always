/**
 * The app style in use (<html data-skin>), for the few places that lay themselves out
 * differently in a style (Home and the tab labels in Modern). Follows changes as they happen.
 */
import { useSyncExternalStore } from "react";
import type { SkinId } from "@/lib/theme";

function subscribe(onChange: () => void) {
  const watch = new MutationObserver(onChange);
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-skin"] });
  return () => watch.disconnect();
}

const read = () => (document.documentElement.dataset["skin"] ?? "classic") as SkinId;

export function useSkin(): SkinId {
  return useSyncExternalStore(subscribe, read, () => "classic");
}
