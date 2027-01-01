# Code as Causality: project page

The site is https://code-as-causality.github.io/. There is no build step: what is in this folder is what is
served.

It is worked on in the `gh-pages` branch of `yunfeixie233/code_as_casuality`, which GitHub also serves at
https://yunfeixie233.github.io/code_as_casuality/. The address above is served from the `main` branch of
`code-as-causality/code-as-causality.github.io`, which holds the same files without this repository's history.
Every path in the page is relative, so the same files serve both addresses. A script at the top of `index.html`
sends a visit at the old address on to the same place at the new one, and drops the service worker and the
saved walkthroughs the old address kept in that browser.

A push to `gh-pages` reaches the new address by itself: a service on the project's machine (`site-sync` under
supervisor, log in `/var/log/portal/site-sync.log`) looks at `gh-pages` once a minute and publishes it when it
has moved. `sh tools/publish.sh` does the same by hand, for when that machine is off.

## Layout

```
index.html        the page
sw.js             service worker: keeps the page and watched walkthroughs for the next visit
assets/           what the page is made of
  app.js            all behaviour of index.html
  styles.css        all styles
  inter.woff2       the page's font (inter-italic.woff2 is its italic, used for prompts)
data/             what the page shows
  site.js           the section order, cases and short titles (window.SITE)
  simulation.json   original prompts, panel order, simulation time, solver names and media hashes
  cuts.json         size of each comparison clip, timing of the teaser clips, cache revisions
  outlines.json     SAM 3 outlines or recorded prompt points for the teaser
  sources/          records of where each case came from; the page does not load them
media/            videos and images (run node tools/audit.mjs for current sizes)
  films/            one walkthrough per case: <ID>.mp4, <ID>-fast.mp4, <ID>.jpg, <ID>-thumb.jpg
  cut/              short clips and stills cut for a case: <ID>-cmp.mp4, <ID>-first.mp4, ...
  simulation/       four synchronized videos, an initial frame and a thumbnail per case
  world/            films of the worlds that take keys, one folder per world: film.mp4, draft.mp4 and a still of each
tools/            helpers that are run by hand (below)
```

The addresses `index.html`, `sw.js` and `media/cut/E02-final.jpg` (the link
preview picture) are public. Keep them where they are.

## Changing the page

- Words and cases: `data/site.js`. Layout and motion: `assets/app.js` and `assets/styles.css`.
- The page has one width: `--wide` at the top of `assets/styles.css`. The top bar, every section and the footer
  take it from `.wrap`, so their edges line up. A block that is narrower (the teaser, which has to fit the
  height of the window, and the benchmark card) is centred in it. The sidebar stays open only where the
  margin beside the column has room for it; that breakpoint follows from `--wide`.
- Type has a short scale, `--fs-1` to `--fs-7` at the top of `assets/styles.css`, and each size has one job:
  40px (`--fs-6`) for a section's headline and 28px for a part's, 21px for the line under a headline and for
  prompts, 17px for text that is read and for names, 14px for notes, captions and labels. 12px is only for
  labels on small pictures, the numbers in dots and the pills of the top bar, and code is 13px. Use one of these
  rather than a new size; the diagrams' SVG text uses the same variables.
- After any change under `assets/` or `data/`, run `node tools/bump.mjs`. The page has one version number.
  It is `VERSION` in `sw.js` and the `?v=` on the page's files in `index.html`.
  A new number makes browsers and the service worker fetch the new files.
- `assets/app.js` builds every media address in one place (`MEDIA`, `cut()`, `filmFile()` at the top).
  Moving a folder, or serving films from another host, is a change there and in `sw.js`.
- A row of comparisons plays its cases one after another, like the teaser. How long a finished case holds
  its last frame and fades is `END` and `FADE` in `world()` in `assets/app.js`.
- Teaser speed is the `PACE` table in `assets/app.js`. To try another pace without editing, open the page
  with `?pace=1.5` (slower) or `?pace=0.8` (faster). The program is typed from the moment a case opens,
  beside the input and the tracks, so those two steps are short. Only the pause button and a press on the
  stage stop the teaser: reading the prompt or the program does not.

## Page sections

The page runs in this order: the teaser, the method figure, the same figure for a heuristic world model,
the benchmarks, and then the downstream applications with an overview above their examples.

- `hero.groups` in `data/site.js` is the teaser: three tasks with up to three cases each. All go through the
  same four steps (`hero.stops`): input, track, program, render. A case says what its first step takes in
  (`input`), and a world that takes keys names its film (`film`) and shows lines of its rules file.
  Every visit opens on the case `hero.first` names (F01). The others follow in a random order, drawn anew each visit.
  A small video is named after its case's `chip` in the rows below, or by a `chip` of its own on the teaser
  case where that name is too long for one line.
  A world painted under two prompts plays one film (`media/world/<id>-<style>/sweep.mp4`) that starts in the
  first look and is wiped to the second by a line about 4.7 s in. `sweep.at` is that second, `sweep.tag` the
  new prompt and `sweep.still` a frame of the second look. Both looks must be the same play, frame for frame.
  A simulation task can be a teaser case too, under its id in `simulations` (F01, the tank exchange). Its clips
  come from its Physics 25 run: the first take, the program's draft, the result, three lines of the recorded
  program, and the run's SAM 3 tracks at the frame the stage holds. Its videos are not the stage's shape (two
  tanks, one above the other), so each frame sits at the stage's height between two bands that continue its own
  border. `data/sources/hero.json` records the files, the program lines and the tracks.
- `method` and `rules` in `data/site.js` are the two pipeline figures. Both are drawn by `pipeline()` in
  `assets/app.js`, so they look alike: a prompt, then numbered steps on a rail (five for the method, six for the rules),
  each with a picture of one case. The method has its own section. The rules are inside the heuristic world
  model group: a group in `apps` that names a `pipeline` has that figure between its lede and its examples. Where the page is wide the figure is a diagram with two lanes, each a dashed line: latent above and
  pixel below (`marks.axis`). A box is centred on the line of the space it is in, the frozen model works along
  the latent line (from noise, through its denoising steps, to a latent with no noise left, drawn as a dot), and
  the only arrows from one line to the other are the encode and the decode. A prompt or a
  key is in neither space. The method's prompt and the keys stay above both lines, and the prompt has
  a short arrow into the first denoising, which runs under it. In the rules figure each
  prompt goes into the denoising it steers: a plate beside the latent line with a short arrow into that run
  (`prompted()`), the first prompt under the line and the new one over it, and the painted pictures carry no label. A step names its `view`. The view `track` draws the case's SAM 3 outlines over
  `first.jpg`, or over the step's own picture (`shots`) when it names one, as the rules do for the painted frame. The views `shot` and `keys` take their pictures from the step's `shots`
  (a second picture fades in over the first) and show what was asked for in the corner: a key (`chip`), or a
  prompt after its kind (`say`).
- `bench` in `data/site.js` is the benchmark section: a title and one row per benchmark, drawn as a radar by
  `bench()`. Adding or removing a row changes the number of axes. Change the count in the title with it.
- `apps` in `data/site.js` is everything under "Downstream applications". It has three groups (video
  generation and editing, world modeling, heuristic world model), a group has parts, and a part lists its
  rows by `id`, in the order they are shown. Moving a row to another part, or changing the order, is an edit
  of those lists. The overview at the top and the sidebar follow them.
- A part lists its rows as lines, one under another: the name of the row, then a button for each of its
  cases. Every case is in sight while scrolling, and nothing is behind a tab. One row of a part has its stage
  open under its line: the first one, then whichever row a case is picked from. A row plays its cases one
  after another, then hands over to the row under it. A link to a row or to a case (`#world-waves`,
  `#case-B03`) opens its stage. A stage has no button for the walkthrough and no link of its own: a
  walkthrough opens from the grid at the end of the page. A part with one row, such as the heuristic world model, has its
  buttons over its stage, without a name beside them.
- The overview (`apps()` in `assets/app.js`) is three columns, a group each. A part with several rows has a
  tile for each row, and a part of one row has a tile for each of its cases. One tile at a time plays a
  result, and the tile under the pointer keeps playing. `STAY` is how long a tile keeps the light.
- The grid of pictures at the end (`wall()` in `assets/app.js`) shows every case from `films`, `acts` and
  `simulations` once. It fills the width of the page and does not move. Hovering over a tile previews the
  result. Clicking opens its walkthrough or the full simulation comparison. `--cols` on `.wl` is how many
  columns it has at each width, and the last row is filled with the first cases again.

## Simulation

The two rows in `SITE.simulations` use the case IDs in `data/simulation.json`. Each `ask` is a short
sentence. The two `views` follow the order of the panels supplied by the solver. Two more
`parameters` describe the shared setup. The **Full prompt** button shows the original instruction.
The timeline maps frames 0 through 123 to the simulation interval including both endpoints.
Direct links such as `#case-sim-T01` keep the spoon experiment separate from the older `#case-T01`.

Run `python3 tools/import-simulations.py /path/to/video-cap-v1/work` with FFmpeg available to
refresh the selected cases. The importer checks the shared inputs, the MiniMax-H3 prompt modes
and the source video used by Code as Causality before copying any media. The three columns show
the solver, MiniMax-H3 with prompt enhancement and Code as Causality. The importer still copies the
MiniMax-H3 run with the original prompt (`original.mp4`), which the page does not show.
Use `node tools/audit.mjs` to check the files and `node tools/bump.mjs` before publishing.

The two names and the credit under them are written once, as `NAMES`, `NOTES` and `AUTHOR` at the top of
`assets/app.js`, so the Simulation columns, every other comparison and the key of the benchmark radar name the
same two results in the same words.

The third row, Scientific animations, uses the paired outputs in `data/sources/cases.json`.
M01 methane, S05 acetylene and S06 ball rebounds start from an image. T15 heat flow starts from text.
S04 heavy domino is an edit, so it also shows the original video. The S04 and S06 walkthroughs replay
the benchmark reference alongside both outputs at matching times.

The domino source and reference come from [PCVE-RigidBench](https://huggingface.co/datasets/ccmoony/PCVE-RigidBench).
The ball diagram and reference excerpt come from [VBVR-Pro-Bench](https://huggingface.co/datasets/Video-Reason/VBVR-Pro-Bench),
© 2026 Hippocampal, Inc., [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).
The walkthrough resizes the diagram and samples the first three seconds of the reference at 24 fps.

## Robotics

E19 uses the original prompt and starting image for Common Manipulation 0048 from
[DAGroup-PKU/RBench](https://huggingface.co/datasets/DAGroup-PKU/RBench)
([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The walkthrough resizes the image
and replays the last two seconds of both results at half speed.

The MiniMax-H3 clip in Video CaP Studio (`hard10-640p-h3`) is the input to `hard10-640p-v20.48`.
The page shortens the prompt for display. The full prompt, input image and videos have hashes in
`data/sources/cases.json`. Run `python3 tools/plain-cut.py /path/to/vcap_registry/versions E19`
to rebuild the comparison from these runs.

## Classifying comparisons

The sections describe the task. For a world modeling example, use the physical or chemical
phenomenon that decides whether the result is correct. An edit that removes a collision belongs
in mechanics. Changing a dress color belongs in video editing. Use one home per comparison.
For example, classify a draining soap film by its interference colors under waves and optics.
The input format is a separate field.
The Video generation row is the exception. It opens the first group with five prompt-only cases
(S03 handprint, W07 vibrating plate, W02 polarizer, M09 milk acidity, D03 dye mixing).

World modeling has ten rows of five cases, each named after one field: Fluid mechanics and Solid mechanics
and heat transfer (the two simulator rows), Microscopic dynamics, Classical mechanics, Waves and optics,
Electromagnetism, Chemistry, Counterfactual, Mathematics and algorithms, and Robotics. There is no fluid or
heat comparison row, because the simulator rows already show fluids and heat. Chemistry is five reactions.
Row ids stay as they were when a row is renamed, so a link such as `#world-water-air` still opens.

Keep five Robotics comparisons in order (E15 bowl, E19 dustpan, E07 dough, E02 chair, E13 flowers).
Keep five examples in Scientific animations and separate the two molecule diagrams with other topics.
This row still uses the original `#world-simulation` link. The S03 handprint is in Video generation.
Give each other comparison row five
distinct cases whose differences are easy to see at playback speed. Check both results against the prompt,
the original input for an edit, and the benchmark reference or scores when available.
The playable worlds in `acts` have their own controls and are counted separately.

Keep the clip ID when a case moves. The link beside a row heading targets the current example
(e.g. `#case-C13`) and keeps it playing. A regular row link cycles through the examples.
When renaming a row, preserve its former anchor in `oldRows` in `assets/app.js`.

## Adding a case

1. Put its walkthrough in `media/films/` and its cuts in `media/cut/`, named by the case ID.
2. Add its sizes to `data/cuts.json` and its text to `data/site.js` (`world`, `films`, and `hero` if it is
   one of the teaser videos). A new row also needs a place in a part of `apps`.
   The row "Heuristic world model" is `acts` in `data/site.js`: each case names a world by `id` and `style` (its
   films are in `media/world/<id>-<style>/`), and its `law` is a line copied from that world's rules.
   If only SAM 3 point prompts are available, use `kind: "prompts"` with the normalized positive
   points from that frame, as in T17. Label these as prompt points in the teaser.
   A teaser case needs, in `media/cut/`: `<ID>-first.mp4` (what the first step plays) and `-first.jpg` (its
   last frame, with corresponding tracks in `data/outlines.json`), `-draft.jpg` and `-final.jpg` (the program's
   draft and the result at that frame), `-render.mp4` (noise over the draft, clearing to the result),
   `-ours.mp4` (the result, unless the case names a `film`), `-loop.mp4` and `-loop.jpg` (its button), and
   `stage` in `data/cuts.json`: the frame size and the seconds of `first` and `ours`.
3. Mirror the row titles, order, clips and input modes in `data/sources/cases.json` and
   `data/sources/teasers.json`. Record the source revision, paired outputs and program lines.
   Check the baseline's prompt setting in the run metadata. Use `baselineNote` to override the
   default enhanced-prompt credit when needed and `guidedNote` for a different coding setup.
4. Run `node tools/audit.mjs` to check the files and the gallery records.
5. Run `node tools/bump.mjs`.

## Circles on a comparison

A red and a blue circle are drawn into a case's comparison clip (and a green one into its original video)
only when the difference sits in one small place that is easy to miss: a bulb at the edge of the frame,
keys in a dark room, a ball among clutter. When the difference fills the frame, or the circle would only
ring the subject, the clip carries none. `comparison.circles` in `data/sources/cases.json` records the
choice for each case, and the case's walkthrough film follows it: circles in both or in neither.
`python3 tools/plain-cut.py RAW_ROOT ID` cuts a clip without circles from the raw results.

The page asks for a case's clips and its film as `...?v=<rev>`, with `rev` from `data/cuts.json`. Give
the case a new `rev` whenever one of those files is replaced, or returning visitors keep the old one.

## Weight

GitHub Pages serves at most 1 GB per site. `node tools/audit.mjs` prints the weight of each folder and how
much of that limit is used, and lists media that nothing uses any more (`--unused` names the files).

Git keeps every old version of a video. Replacing a film adds its full size to the repository for good,
so re-encode a film only when it is final, and prefer adding a new file to rewriting an existing one.

## Preview

Any static server works, for example `python3 -m http.server 8000`, then open http://localhost:8000/.
