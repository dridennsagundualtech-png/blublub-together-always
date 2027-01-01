// Static SPA build for Capacitor (Android/iOS). No SSR, no server runtime.
// Output: dist/ with index.html at its root.
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { cpSync, existsSync } from "node:fs";
import path from "node:path";

/**
 * Files the phone app carries besides the app's own code, copied into the build as they are:
 *  - .phone-cache/hosted/ — the pictures that live on Lovable's servers (Our Room furniture and
 *    backgrounds, seeds, food roulette, part of the feelings pack), downloaded by
 *    scripts/phone/fetch-hosted-pictures.mjs. They keep their "/__l5e/assets-v1/…" paths, so
 *    the addresses in the code point at the copy inside the app and work offline.
 *  - spa/static/ — other offline copies, e.g. the mini map's Leaflet library.
 */
function carryOfflineFiles(): Plugin {
  const root = process.cwd();
  const sources = [path.join(root, ".phone-cache/hosted"), path.join(root, "spa/static")];
  let outDir = "";
  return {
    name: "blublub:carry-offline-files",
    apply: "build",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    writeBundle() {
      for (const source of sources) {
        if (existsSync(source)) cpSync(source, outDir, { recursive: true });
      }
      if (!existsSync(sources[0]!)) {
        this.warn(
          "No downloaded pictures (.phone-cache/hosted): Our Room pictures will be missing. " +
            "Run `npm run phone:sync`, which downloads them first.",
        );
      }
    },
  };
}

export default defineConfig({
  // The SPA entry HTML lives in spa/ so it is never served by the SSR deployment.
  root: path.resolve(process.cwd(), "spa"),
  publicDir: path.resolve(process.cwd(), "public"),
  plugins: [
    carryOfflineFiles(),
    tsConfigPaths({ root: process.cwd() }),
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      routesDirectory: path.resolve(process.cwd(), "src/routes"),
      generatedRouteTree: path.resolve(process.cwd(), "src/routeTree.gen.ts"),
    }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    // Order matters: the exact swaps must come before the general "@" shortcut.
    alias: [
      // A phone app has no server. The web app's server-only pieces are swapped for small
      // client-safe stand-ins (see the notes at the top of each file in src/spa/).
      {
        find: /^@\/lib\/admin\.functions$/,
        replacement: path.resolve(process.cwd(), "src/spa/admin.functions.ts"),
      },
      {
        find: /^@tanstack\/react-start$/,
        replacement: path.resolve(process.cwd(), "src/spa/react-start.ts"),
      },
      {
        find: /^@\/lib\/platform$/,
        replacement: path.resolve(process.cwd(), "src/spa/platform.ts"),
      },
      // Real Android notifications, and the reminders/widgets upkeep (src/spa/notify.ts, phone.ts).
      {
        find: /^@\/lib\/notify$/,
        replacement: path.resolve(process.cwd(), "src/spa/notify.ts"),
      },
      {
        find: /^@\/lib\/phone$/,
        replacement: path.resolve(process.cwd(), "src/spa/phone.ts"),
      },
      // Message alerts while the app is closed (src/spa/alerts.ts).
      {
        find: /^@\/lib\/alerts$/,
        replacement: path.resolve(process.cwd(), "src/spa/alerts.ts"),
      },
      // The app lock's fingerprint / face unlock (src/spa/biometric.ts).
      {
        find: /^@\/lib\/biometric$/,
        replacement: path.resolve(process.cwd(), "src/spa/biometric.ts"),
      },
      // "Download everything" saves into the phone's Downloads folder (src/spa/save-file.ts).
      {
        find: /^@\/lib\/save-file$/,
        replacement: path.resolve(process.cwd(), "src/spa/save-file.ts"),
      },
      { find: "@", replacement: path.resolve(process.cwd(), "src") },
    ],
  },
  base: "./",
  build: {
    outDir: path.resolve(process.cwd(), "dist"),
    emptyOutDir: true,
  },
});
