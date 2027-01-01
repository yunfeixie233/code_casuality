#!/usr/bin/env node
// Gives the page a new version number, so browsers and the service worker fetch the changed files.
// The number lives in sw.js (VERSION) and on the ?v= of the page's own files in the two HTML pages.
// Run after any change to assets/ or data/:   node tools/bump.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const write = (file, text) => fs.writeFileSync(path.join(root, file), text);

const worker = read("sw.js"), found = /const VERSION = (\d+);/.exec(worker);
if (!found) throw new Error("sw.js has no VERSION line");
const next = Number(found[1]) + 1;
write("sw.js", worker.replace(found[0], `const VERSION = ${next};`));

// Only the files that belong to the main page.
const own = /((?:assets\/(?:app\.js|styles\.css)|data\/site\.js)\?v=)\d+/g;
for (const page of ["index.html"]) {
  const html = read(page), hits = html.match(own);
  if (!hits) throw new Error(`${page} links none of the page's files`);
  write(page, html.replace(own, `$1${next}`));
  console.log(`${page}: ${hits.length} link${hits.length > 1 ? "s" : ""} now ?v=${next}`);
}
console.log(`sw.js: VERSION ${found[1]} -> ${next}`);
