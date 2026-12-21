// Builds the dashboard for the plugin: ../kautkata/assets/dashboard/ (dashboard.js, an ES module, its chunks, dashboard.css). Run build.sh.
// Not minified, so the shipped file stays readable (WordPress.org guideline 4); the source is this folder plus the
// shopify/app files it imports, copied into the public plugin repository's dashboard/app/ by source.mjs.
import { defineConfig } from "vite";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
// `~`: the app's source, in xnf/kautkata.com shopify/app; in the public plugin repository its copy in dashboard/app/ (source.mjs).
const appSrc = process.env.KAUTKATA_APP_SRC ?? (existsSync(here("app")) ? here("app") : here("../../shopify/app"));

export default defineConfig({
  root: here("."),
  esbuild: { jsx: "automatic" },
  resolve: { alias: { "~": appSrc } },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: here("../kautkata/assets/dashboard"),
    emptyOutDir: true,
    minify: false,
    sourcemap: false,
    cssCodeSplit: false,
    lib: { entry: here("main.tsx"), formats: ["es"], fileName: () => "dashboard.js", cssFileName: "dashboard" },
    // The help texts of each language are their own files, loaded only for the admin's language.
    rollupOptions: { output: { assetFileNames: "dashboard[extname]", chunkFileNames: "[name]-[hash].js" } },
  },
});
