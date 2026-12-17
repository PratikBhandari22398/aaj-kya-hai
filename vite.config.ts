import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ command, isPreview }) => {
  const isMobile = process.env["BUILD_TARGET"] === "mobile";
  return {
    resolve: {
      alias: { "@": path.resolve(process.cwd(), "src") },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
      ],
      ignoreOutdatedRequests: true,
    },
    server: {
      host: "::",
      port: 8080,
      watch: {
        ignored: ["**/public/tesseract/**"],
      },
    },
    plugins: [
      tailwindcss(),
      tsConfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart({
        // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
        server: { entry: "server" },
        ...(isMobile
          ? {
              spa: {
                enabled: true,
                maskPath: "/",
                prerender: {
                  enabled: true,
                  outputPath: "/index.html",
                  crawlLinks: false,
                },
              },
            }
          : {}),
        importProtection: {
          behavior: "error",
          client: {
            files: ["**/server/**"],
            specifiers: ["server-only"],
          },
        },
      }),
      ...((command === "build" || isPreview) && !isMobile
        ? [nitro({ defaultPreset: "cloudflare-module" })]
        : []),
      viteReact(),
      // Offline support for the published web app only. The worker is registered solely by
      // src/lib/offline-support.ts, which refuses to run in dev, native mobile, and embedded previews.
      ...(!isMobile
        ? [
            VitePWA({
              registerType: "autoUpdate",
              injectRegister: null,
              devOptions: { enabled: false },
              filename: "sw.js",
              outDir: "dist/client",
              manifest: false,
              workbox: {
                navigateFallback: null,
                globPatterns: ["**/*.{js,css,svg,png,webmanifest}"],
                globIgnores: ["tesseract/**"],
                runtimeCaching: [
                  {
                    // Pages: always try the network first, fall back to the last copy when offline.
                    urlPattern: ({ request, url }) =>
                      request.mode === "navigate" && !url.pathname.startsWith("/~oauth"),
                    handler: "NetworkFirst",
                  },
                  {
                    urlPattern: ({ url, sameOrigin }) =>
                      sameOrigin && url.pathname.startsWith("/assets/"),
                    handler: "CacheFirst",
                    options: { cacheName: "app-assets" },
                  },
                ],
              },
            }),
          ]
        : []),
    ],
  };
});
