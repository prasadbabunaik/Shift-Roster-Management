// Builds docs/style.css (Tailwind) for the GitHub Pages demo: `node docs/build/build-css.mjs`
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
const dir = path.dirname(fileURLToPath(import.meta.url));
const from = path.join(dir, "style.src.css");
const out = await postcss([tailwind({ optimize: { minify: true } })]).process(readFileSync(from, "utf8"), { from });
writeFileSync(path.join(dir, "..", "style.css"), out.css);
console.log("docs/style.css", out.css.length, "bytes");
