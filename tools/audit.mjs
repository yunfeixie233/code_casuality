#!/usr/bin/env node
// Compares the media the page asks for with the media on disk, and adds up what the site weighs.
// It lists files the page needs but cannot find (and exits with 1), files nothing uses, and the size of
// each folder against the 1 GB that GitHub Pages allows for a site.
// Run:   node tools/audit.mjs          add --unused to list every unused file
import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const at = file => path.join(root, file);
const LIMIT = 1e9;

// data/site.js sets window.SITE. Read it the way the page does.
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(at("data/site.js"), "utf8"), sandbox);
const SITE = sandbox.window.SITE;
const cuts = JSON.parse(fs.readFileSync(at("data/cuts.json"), "utf8"));
const outlines = JSON.parse(fs.readFileSync(at("data/outlines.json"), "utf8"));
const simulations = JSON.parse(fs.readFileSync(at("data/simulation.json"), "utf8"));
const prompts = JSON.parse(fs.readFileSync(at("data/sources/prompts.json"), "utf8"));
const teaserSources = JSON.parse(fs.readFileSync(at("data/sources/hero.json"), "utf8"));

// The same addresses assets/app.js builds.
const need = new Map();
const want = (file, why) => { if (!need.has(file)) need.set(file, why); };
const cut = (id, leaf, why) => want(`media/cut/${id}-${leaf}`, why);
// A teaser that names a film of its own has no ours.mp4.
const heroes = SITE.hero.groups.flatMap(group => group.cases);
for (const cfg of heroes) {
  for (const leaf of ["first.mp4", "first.jpg", "render.mp4", "draft.jpg", "final.jpg", "loop.mp4", "loop.jpg"]) cut(cfg.id, leaf, "teaser");
  if (cfg.film) want(`media/${cfg.film}`, "teaser"); else cut(cfg.id, "ours.mp4", "teaser");
  if (cfg.sweep) want(`media/${cfg.sweep.still}`, "teaser");
}
for (const leaf of ["first.jpg", "draft.jpg", "noise.jpg", "final.jpg"]) cut(SITE.method.id, leaf, "method");
want("media/cut/noise.png", "pipeline diagrams");
const clips = SITE.world.flatMap(row => row.groups ? row.groups.flatMap(group => group.clips) : row.clips);
const tasks = SITE.simulations.flatMap(row => row.clips);
// The page shows the reference, the run with the enhanced prompt and the method. The importer also keeps the run
// with the original prompt (original.mp4): its hash is checked below, and it is listed as unused.
const simFiles = ["simulation.mp4", "enhanced.mp4", "ours.mp4", "original.mp4", "initial.png", "mini.jpg"];
for (const { id } of tasks) for (const file of simFiles) if (file !== "original.mp4") want(`media/simulation/${id}/${file}`, "simulation");
for (const clip of clips) {
  for (const leaf of ["cmp.mp4", "cmp.jpg", "mini.jpg"]) cut(clip.id, leaf, "comparison");
  if (clip.edit) for (const leaf of ["src.mp4", "src.jpg"]) cut(clip.id, leaf, "comparison input");
}
const card = /property="og:image" content="[^"]*?\/(media\/[^"]+)"/.exec(fs.readFileSync(at("index.html"), "utf8"));
if (card) want(card[1], "link preview");
// A world that takes keys has one folder: media/world/<id>-<style>/.
for (const clip of SITE.acts.clips) {
  for (const leaf of ["poster.jpg", "film.mp4", "draft.mp4", "draft.jpg", "mini.jpg"]) want(`media/world/${clip.id}-${clip.style}/${leaf}`, "heuristic world model");
}

function walk(dir) {
  return fs.readdirSync(at(dir), { withFileTypes: true }).flatMap(entry => {
    const file = `${dir}/${entry.name}`;
    return entry.isDirectory() ? walk(file) : [file];
  });
}
const size = file => fs.statSync(at(file)).size;
const mb = bytes => (bytes / 1e6).toFixed(1).padStart(7) + " MB";

const have = new Set(walk("media"));
const missing = [...need].filter(([file]) => !have.has(file));
const unused = [...have].filter(file => !need.has(file));

// Every case in the data needs its sizes, and a teaser case its outline.
const gaps = [];
// verify-prompts.py checks the two source runs, their actual prompts and the
// decoded frames. This fast, offline check binds those records to the site.
const hash = value => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
const records = new Set();
function checkTask(key, record) {
  if (records.has(record.case)) gaps.push(`${key} duplicates the task ${record.case}`);
  records.add(record.case);
}

function checkPrompt(key, record, kind) {
  const p = prompts.cases[key];
  checkTask(key, record);
  if (!p || p.case !== record.case || p.mode !== "enhanced" || p.model !== "gpt-6.3-astra" ||
      p.kind !== kind || ![p.key, p.prompt_sha256, p.baseline_sha256, p.guided_sha256, p.program_sha256].every(hash) ||
      (kind !== "T2VA" && !hash(p.input_rgb_sha256)) || p.baseline_sha256 === p.guided_sha256 ||
      !p.renders?.length || p.renders.some(r => !hash(r.target) || !Object.values(r).every(hash))) {
    gaps.push(`Missing or invalid Astra enhancement record for ${key}`);
    return null;
  }
  return p;
}
if (prompts.revision !== "199b7d0e1fd95e7b3eafa8c15eca692534142427" ||
    Object.keys(prompts.cases).length + Object.keys(prompts.archived).length !== clips.length + tasks.length)
  gaps.push("Check the MiniMax-H3 guide revision and the number of prompt records");
// The simulation namespace is separate from the comparisons (both have had a T01).
if (SITE.simulations.length !== 2 || SITE.simulations.some(row => row.clips.length !== 5) ||
    tasks.map(t => t.id).join() !== Object.keys(simulations).join())
  gaps.push("data/site.js: the two simulation rows must match the ten imported tasks in order");
for (const { id, ask, method, views, parameters } of tasks) {
  const rec = simulations[id];
  const proof = rec && checkPrompt("sim-" + id, rec, "I2VA");
  if (!proof || proof.baseline_sha256 !== rec.sha256["enhanced.mp4"] ||
      proof.guided_sha256 !== rec.sha256["ours.mp4"] || proof.baseline_sha256 === rec.sha256["original.mp4"])
    gaps.push(`Check the enhanced pair for simulation ${id}`);
  if (!rec?.case.startsWith(id + "-") || !rec.prompt || !rec.solver || !rec.unit || !(rec.duration > 0) ||
      !rec.width || !rec.height || rec.frames !== 124 || rec.fps !== 24 ||
      !["Left,Right", "Top,Bottom"].includes(rec.panels.join()))
    gaps.push(`data/simulation.json: check the input, timing and panel order for ${id}`);
  if (!ask.endsWith(".") || !method || views.length !== 2 || parameters.length !== 2 ||
      parameters.some(([label, value]) => !label || !value))
    gaps.push(`data/site.js: check the title and conditions for ${id}`);
  for (const file of simFiles) {
    const path = `media/simulation/${id}/${file}`;
    if (have.has(path) && createHash("sha256").update(fs.readFileSync(at(path))).digest("hex") !== rec?.sha256[file])
      gaps.push(`${path} differs from the imported simulation`);
  }
}
for (const clip of clips) if (!cuts[clip.id]?.cmp) gaps.push(`data/cuts.json has no cmp size for ${clip.id}`);
for (const cfg of heroes) {
  if (!cuts[cfg.id]?.stage?.first) gaps.push(`data/cuts.json has no stage timing for ${cfg.id}`);
  if (!outlines[cfg.id]) gaps.push(`data/outlines.json has no outline for ${cfg.id}`);
  if (cfg.keys || prompts.archived[cfg.id]) continue;
  const src = teaserSources[cfg.id];
  const proof = prompts.cases[simulations[cfg.id] ? "sim-" + cfg.id : cfg.id];
  if (!src || !proof || src.case !== proof.case || src.program.sha256 !== proof.program_sha256 ||
      src.final.sha256 !== proof.guided_sha256 || (cfg.edit && src.first.rgb_sha256 !== proof.input_rgb_sha256) ||
      (proof.kind === "T2VA" && src.first.sha256 !== proof.baseline_sha256))
    gaps.push(`Check the teaser sources for ${cfg.id}`);
}
// A clip has one home in the gallery. Check the source list against the public rows, so moves and
// replacements cannot leave an old catalog behind.
// The keyboard demos live in SITE.acts and do not count as model comparisons.
const simulation = SITE.world.find(row => row.id === "simulation");
if (simulation?.clips?.length !== 5)
  gaps.push("data/site.js: keep five comparisons in Microscopic dynamics");
const sizes = SITE.world.filter(row => row.id !== "manipulation" && row.id !== "simulation")
  .map(row => row.groups ? row.groups.flatMap(group => group.clips).length : row.clips.length);
const robotics = SITE.world.find(row => row.id === "manipulation");
if (robotics?.clips?.map(clip => clip.id).join(",") !== "E15,E19,E07,E02,E13")
  gaps.push("data/site.js: keep the Robotics comparisons in order (E15, E19, E07, E02, E13)");
if (sizes.some(size => size < 4 || size > 6))
  gaps.push(`data/site.js: give each row except Microscopic dynamics and Robotics four to six comparisons (found ${sizes.join(", ")})`);
const byId = new Map(clips.map(clip => [clip.id, clip]));
if (byId.size !== clips.length) gaps.push("data/site.js: a case ID occurs in multiple comparisons");
for (const name of ["cases"]) {
  const file = `data/sources/${name}.json`;
  const groups = JSON.parse(fs.readFileSync(at(file), "utf8"));
  if (groups.length !== SITE.world.length) gaps.push(`${file}: unexpected row count`);
  for (const [i, row] of SITE.world.entries()) {
    const actual = groups[i];
    const expected = row.groups ? row.groups.flatMap(group => group.clips) : row.clips;
    if (actual?.title !== row.title || actual?.clips?.length !== expected.length) {
      gaps.push(`${file}: check the title and size of ${row.id}`);
      continue;
    }
    for (const [j, clip] of expected.entries()) {
      const record = actual.clips[j];
      if (record.id !== clip.id || record.title !== clip.ask || (record.mode === "v2v") !== Boolean(clip.edit))
        gaps.push(`${file}: check the ID, title and input mode of ${clip.id} in ${row.id}`);
      if (clip.archived) {
        checkTask(clip.id, record);
        const archived = prompts.archived[clip.id];
        const content = createHash("sha256");
        for (const path of [...have].filter(p => p.startsWith(`media/cut/${clip.id}-`)).sort())
          content.update(fs.readFileSync(at(path)));
        const sha = content.digest("hex");
        if (row.id !== "editing" || !clip.edit || !["H02", "H03", "H07", "H08", "H09"].includes(clip.id) || prompts.cases[clip.id] ||
            clip.guidedNote !== (clip.id === "H03" ? "Pixel-editing program" : undefined) ||
            archived?.case !== record.case || sha !== archived?.cut_sha256 || cuts[clip.id]?.rev !== sha.slice(0, 16))
          gaps.push(`Check archived comparison ${clip.id}`);
        continue;
      }
      const proof = checkPrompt(clip.id, record, { t2v: "T2VA", i2v: "I2VA", v2v: "Ref2VA" }[record.mode]);
      if (!proof) continue;
      const files = record.source;
      if (![files.baseline, files.guided, record.program.path].every(name => name?.split(/[/.]/).includes(record.case)) ||
          (clip.edit || record.mode === "i2v") && !files.input ||
          proof.paired_run !== files.paired_run ||
          (files.paired_run && (record.mode !== "i2v" || record.program.sha256 !== proof.program_sha256)))
        gaps.push(`Check the source paths for ${clip.id}`);
      if ("baselineNote" in clip || "guidedNote" in clip || proof.lines?.[record.program.highlight] !== clip.law[1])
        gaps.push(`Check the credits and program for ${clip.id}`);
      const hero = heroes.find(h => h.id === clip.id);
      if (hero && hero.steps.some((step, i) => proof.lines?.[record.program.lines[i]] !== step[1]))
        gaps.push(`Check the teaser program for ${clip.id}`);
      const content = createHash("sha256");
      for (const path of [...have].filter(p => p.startsWith(`media/cut/${clip.id}-`)).sort())
        content.update(fs.readFileSync(at(path)));
      const sha = content.digest("hex");
      if (sha !== proof.cut_sha256 || cuts[clip.id]?.rev !== sha.slice(0, 16))
        gaps.push(`Media changed for ${clip.id}. Recheck its source frames with tools/verify-prompts.py`);
    }
  }
}
// The page shows a row only if a part names it, and each task of the teaser leads to a group or a part of the page.
const pageParts = SITE.apps.groups.flatMap(group => group.parts), anchors = [...SITE.apps.groups, ...pageParts].map(item => item.id);
const rowIds = new Set([...SITE.world, ...SITE.simulations, SITE.acts].map(row => row.id)), placed = pageParts.flatMap(part => part.rows);
for (const id of placed) if (!rowIds.has(id)) gaps.push(`data/site.js: a part names the row "${id}", which does not exist`);
for (const id of rowIds) if (placed.filter(row => row === id).length !== 1) gaps.push(`data/site.js: the row "${id}" is in ${placed.filter(row => row === id).length} parts, not one`);
if (new Set(anchors).size !== anchors.length) gaps.push("data/site.js: a group and a part share an id");
for (const group of SITE.hero.groups) if (!anchors.includes(group.id)) gaps.push(`data/site.js: the teaser task "${group.id}" has no part of the page`);
// The pictures of the rules figure.
for (const leaf of SITE.rules.steps.flatMap(step => step.shots)) leaf.includes("/") ? want(`media/${leaf}`, "rules figure") : cut(SITE.rules.id, leaf, "rules figure");
console.log("Weight by folder");
const folders = new Map();
for (const file of have) {
  const key = file.split("/").slice(0, 2).join("/");
  folders.set(key, (folders.get(key) || 0) + size(file));
}
let total = 0;
for (const dir of fs.readdirSync(root, { withFileTypes: true })) {
  if (dir.name === ".git") continue;
  const bytes = dir.isDirectory() ? walk(dir.name).reduce((sum, file) => sum + size(file), 0) : size(dir.name);
  total += bytes;
}
for (const [key, bytes] of [...folders].sort((a, b) => b[1] - a[1])) console.log(`  ${mb(bytes)}  ${key}/`);
console.log(`  ${mb(total)}  whole site, ${(100 * total / LIMIT).toFixed(0)}% of the GitHub Pages limit of 1 GB`);

const waste = unused.reduce((sum, file) => sum + size(file), 0);
console.log(`\nMedia the page uses: ${need.size} files. On disk: ${have.size}.`);
console.log(`Unused: ${unused.length} files, ${mb(waste).trim()}${unused.length && !process.argv.includes("--unused") ? "  (list them with --unused)" : ""}`);
if (process.argv.includes("--unused")) for (const file of unused.sort()) console.log(`  ${mb(size(file))}  ${file}`);

if (missing.length || gaps.length) {
  console.log(`\nMissing: ${missing.length} files`);
  for (const [file, why] of missing) console.log(`  ${file}  (${why})`);
  for (const gap of gaps) console.log(`  ${gap}`);
  process.exit(1);
}
console.log("Nothing the page needs is missing.");
console.log(`Checked GPT-6.3 Astra prompt records for ${clips.length - Object.keys(prompts.archived).length} comparisons and ${tasks.length} simulations. Checked ${Object.keys(prompts.archived).length} archived cuts.`);
