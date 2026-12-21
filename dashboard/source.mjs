// Copies the Kautkata app files the dashboard is built from (shopify/app/…, imported as ~/…) into <dir>/app/, for the
// public plugin repository, where `~` then points to dashboard/app/. Run in xnf/kautkata.com: node wordpress/dashboard/source.mjs <dir>
import { build } from "vite";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, "../../shopify/app");
if (!process.argv[2]) throw new Error("usage: node source.mjs <public repository>/dashboard");
const out = join(process.argv[2], "app");
const used = new Set();
process.chdir(here);
await build({
  configFile: join(here, "vite.config.ts"),
  logLevel: "silent",
  build: { write: false },
  plugins: [{ name: "kautkata-source", load(id) { const f = id.split("?")[0]; if (f.startsWith(app + "/")) used.add(f); } }],
});
rmSync(out, { recursive: true, force: true });
for (const f of [...used].sort()) {
  const to = join(out, relative(app, f));
  mkdirSync(dirname(to), { recursive: true });
  cpSync(f, to);
}
console.log(`${used.size} files → ${out}`);
