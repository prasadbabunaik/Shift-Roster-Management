// Builds the GitHub Pages demo assets: `node docs/build/build-css.mjs`
//  - docs/style.css                 (Tailwind, from docs/build/style.src.css)
//  - WRLDC-Shift-Roster-Demo.html   (single-file offline copy of docs/)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
const dir = path.dirname(fileURLToPath(import.meta.url));
const docs = path.join(dir, "..");
const from = path.join(dir, "style.src.css");
const out = await postcss([tailwind({ optimize: { minify: true } })]).process(readFileSync(from, "utf8"), { from });
writeFileSync(path.join(docs, "style.css"), out.css);
const inline = (f) => readFileSync(path.join(docs, f), "utf8").replace(/<\/script/g, "<\\/script");
const html = readFileSync(path.join(docs, "index.html"), "utf8")
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>${out.css}</style>`)
  .replace('<script src="engine.js"></script>', () => `<script>${inline("engine.js")}</script>`)
  .replace('<script src="app.js"></script>', () => `<script>${inline("app.js")}</script>`);
writeFileSync(path.join(docs, "..", "WRLDC-Shift-Roster-Demo.html"), html);
console.log("built docs/style.css and WRLDC-Shift-Roster-Demo.html");
