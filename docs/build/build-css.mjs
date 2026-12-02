// Builds the GitHub Pages demo assets: `node docs/build/build-css.mjs`
//  - docs/build/style.src.css       (regenerated from src/app/globals.css so the demo shares the app's theme)
//  - docs/style.css                 (Tailwind)
//  - WRLDC-Shift-Roster-Demo.html   (single-file offline copy of docs/, logos inlined)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
const dir = path.dirname(fileURLToPath(import.meta.url));
const docs = path.join(dir, "..");
const root = path.join(docs, "..");
const from = path.join(dir, "style.src.css");
const app = readFileSync(path.join(root, "src/app/globals.css"), "utf8");
writeFileSync(
  from,
  app.replace(
    '@import "tailwindcss";\n@import "./gov-loader.css";\n',
    '@import "tailwindcss" source(none);\n@source "../app.js";\n@source "../engine.js";\n@source "../index.html";\n/* GENERATED from src/app/globals.css by docs/build/build-css.mjs — edit that file, not this one. */\n',
  ),
);
const out = await postcss([tailwind({ optimize: { minify: true } })]).process(readFileSync(from, "utf8"), { from });
writeFileSync(path.join(docs, "style.css"), out.css);
const dataUri = (f) => `data:image/png;base64,${readFileSync(path.join(docs, f)).toString("base64")}`;
const inline = (f) => readFileSync(path.join(docs, f), "utf8").replace(/<\/script/g, "<\\/script");
const html = readFileSync(path.join(docs, "index.html"), "utf8")
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>${out.css}</style>`)
  .replace('<link rel="icon" href="logo-icon.png">', () => `<link rel="icon" href="${dataUri("logo-icon.png")}">`)
  .replace('<script src="engine.js"></script>', () => `<script>${inline("engine.js")}</script>`)
  .replace('<script src="app.js"></script>', () =>
    `<script>${inline("app.js").replace('const LOGO_FULL = "logo-full.png", LOGO_ICON = "logo-icon.png";', `const LOGO_FULL = "${dataUri("logo-full.png")}", LOGO_ICON = "${dataUri("logo-icon.png")}";`)}</script>`);
if (!html.includes("data:image/png;base64")) throw new Error("logo inlining failed");
writeFileSync(path.join(root, "WRLDC-Shift-Roster-Demo.html"), html);
console.log("built docs/style.css and WRLDC-Shift-Roster-Demo.html");
