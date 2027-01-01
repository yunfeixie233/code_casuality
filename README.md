# Code as Causality project page

[GitHub Pages](https://code-as-causality.github.io/) serves
[`project/docs`](https://github.com/code-as-causality/code-as-causality.github.io/tree/project/docs).
Follow the [publish instructions](https://github.com/code-as-causality/code-as-causality.github.io/blob/project/docs/README.md#preview-and-publish)
in that folder for a live release.

This checkout maintains `gh-pages` at the [old address](https://yunfeixie233.github.io/code_as_casuality/).
The redirect preserves the path, query and case link, and clears the old service worker and saved videos.
The controller’s `site-sync` service mirrors this branch to the organisation’s `main` branch once a minute.
`sh tools/publish.sh` updates the same mirror manually.

To take demo changes from this mirror live, merge them into `docs/` on `project`. Preserve the Code link
and any project-specific files. Verify the prompt and media records in the destination, bump its cache
version, run the audit and push `project`. Check playback on the public site after deployment.

## Layout

```
index.html        the page
sw.js             service worker: keeps the page for the next visit
assets/           what the page is made of
  app.js            all behaviour of index.html
  styles.css        all styles
  inter.woff2       the page's font (inter-italic.woff2 is its italic, used for prompts)
data/             what the page shows
  site.js           the section order, cases and short titles (window.SITE)
  simulation.json   original prompts, panel order, simulation time, solver names and media hashes
  cuts.json         size of each comparison clip, timing of the teaser clips, cache revisions
  outlines.json     SAM 3 outlines or recorded prompt points for the teaser
  sources/          case, prompt and program provenance for the offline audit
media/            videos and images (run node tools/audit.mjs for current sizes)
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
- `assets/app.js` builds every media address in one place (`MEDIA`, `cut()` at the top).
  Moving a folder, or serving media from another host, is a change there.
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
  Set `tagBelow` on a teaser case when the step label would cover the subject at the top.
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
  `#case-B03`) opens its stage. A stage has no link of its own. A part with one row, such as the heuristic world model, has its
  buttons over its stage, without a name beside them.
- The overview (`apps()` in `assets/app.js`) is three columns, a group each. A part with several rows has a
  tile for each row, and a part of one row has a tile for each of its cases. One tile at a time plays a
  result, and the tile under the pointer keeps playing. `STAY` is how long a tile keeps the light.
- The page ends with the heuristic world model. It has no walkthrough films: the button, the grid of every
  case and the dialog that opened them are gone, and so are `media/films/`, the `films` list in
  `data/site.js` and `data/sources/teasers.json`, which recorded the films' hashes. They are in the
  repository's history (the last commit with them is `cc88823`).

## Verifying the comparisons

The gallery credits GPT-6.3 Astra for MiniMax-H3 prompt enhancement on 45 comparisons and
ten simulations. The five edits restored from the original gallery display only the baseline
model name. H03 also omits the author credit because the recording does not identify the code
author. Both checks verify the archived media hashes. The Python check keeps them with `--write`.

The gallery shows selected examples. The radar chart summarizes separate evaluation runs with
different prompt settings. Scripted worlds compare a rules draft with its render.

The page shows short descriptions. `data/sources/prompts.json` records the prompt mode, model,
guide revision and hashes of the enhanced prompts, source videos and program. The `sim-` prefix
distinguishes simulation tasks. `data/sources/cases.json` maps each gallery slot to its source.

B06 uses the paired record in the Studio archive (`ple-gallery-v20.49`). The verifier matches
both videos byte for byte with the dataset and checks the saved first-stage prompt against the
[original P29 task](https://github.com/Einsia/phys-last-exam/tree/9af43dc004e40a18137801481fb07a19da533742/easy/P29).
Keep `first_frame.png` and `prompt.txt` together in `work/benchmarks/phys_last_exam/inputs/easy/P29/`
under the project checkout.

Dataset paths start at the root of `code_as_causal`. Studio output paths start at
`video-cap-v1/work/runs`. Original image and video inputs are relative to `video-cap-v1`.

Use the Video CaP Python environment with the original inputs, runs and trajectory archives in place.

```sh
PROJECT=/path/to/video-cap-v1
DATASET=/path/to/code_as_causal
"$PROJECT/work/venv/bin/python" tools/verify-prompts.py "$DATASET" "$PROJECT"
node tools/audit.mjs
```

The first command checks the saved prompt against the [pinned MiniMax-H3 writing
guides](https://github.com/MiniMax-AI/MiniMax-H3/tree/199b7d0e1fd95e7b3eafa8c15eca692534142427/skills/h3-prompt-writing).
It checks render settings, source pixels, the prompt records for both results, each active editing
pass and the program. It decodes both sides of every comparison and checks frame timing and
brightness against the source videos, allowing for encoding and existing locator circles.
Simulation videos use direct file hashes. After replacing any media, run the first command with
`--write` to refresh the records and cache revisions. It writes only after every case passes.

The second command works from this checkout alone. It checks the displayed lines of code, sources,
prompt records, media digests and cache revisions. Keep the original run logs on the controller.

## Simulation

The two rows in `SITE.simulations` use the case IDs in `data/simulation.json`. Each `ask` is a short
sentence. The two `views` follow the order of the panels supplied by the solver. Two more
`parameters` describe the shared setup. The **Full prompt** button shows the original instruction.
The timeline maps frames 0 through 123 to the simulation interval including both endpoints.
Simulation links use the `sim-` prefix, as in `#case-sim-M04` for the bouncing ball.

Run `python3 tools/import-simulations.py /path/to/video-cap-v1/work` with FFmpeg available to
refresh the selected cases. The importer checks the shared inputs, the MiniMax-H3 prompt modes
and the source video used by Code as Causality before copying any media. The three columns show
the solver, MiniMax-H3 with prompt enhancement and Code as Causality. The importer still copies the
MiniMax-H3 run with the original prompt (`original.mp4`), which the page does not show.
Refresh the prompt records, run the offline audit and use `node tools/bump.mjs` before publishing.

The two model names and their credits are defined once in `assets/app.js`. The gallery and
simulation viewer share those credits. The radar uses just the method names.

The Microscopic dynamics row contains the bond angle of water, cell division, heat flow,
electron transitions and a fission chain. All five start from text.
The counting and connected-vessel tasks use [VBVR-Pro-Bench](https://huggingface.co/datasets/Video-Reason/VBVR-Pro-Bench),
© 2026 Hippocampal, Inc., [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).

## Robotics

The five tasks use Common Manipulation from [DAGroup-PKU/RBench](https://huggingface.co/datasets/DAGroup-PKU/RBench)
([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). E19 shows the hinged door of the storage box
in task 0039. E07 uses the recorded pair from task 0046.

## Classifying comparisons

The sections describe the task. For a world modeling example, use the physical or chemical
phenomenon that decides whether the result is correct. The ramp collision illustrates momentum in mechanics.
Recoloring the presenter’s dress illustrates video editing. Use one home per comparison.
For example, classify a draining soap film by its interference colors under waves and optics.
The input format is a separate field.

The opening group covers characters and scenes. Video generation pairs two takes of the
same shot. Video editing adds the original clip alongside both results. The five generation
slots keep their previous IDs so shared links still work. Source records point to the paired
Studio runs in `portrait-gallery-h3-pe` and `portrait-gallery-v20.48-astra`.

World modeling has ten rows of five cases, each named after one field: Fluid mechanics and Solid mechanics
and heat transfer (the two simulator rows), Microscopic dynamics, Classical mechanics, Waves and optics,
Electromagnetism, Chemistry, Counterfactual, Mathematics and algorithms, and Robotics. There is no fluid or
heat comparison row, because the simulator rows already show fluids and heat. Chemistry is five reactions.
Row ids stay as they were when a row is renamed, so a link such as `#world-water-air` still opens.

Keep five Robotics comparisons in order (E15 bowl, E19 storage box, E07 dough, E02 chair, E13 flowers).
The Microscopic dynamics row keeps the original `#world-simulation` link.
Give each other comparison row five distinct cases whose differences are easy to see at playback speed. Check both results against the prompt,
the original input for an edit, and the benchmark reference or scores when available.
The playable worlds in `acts` have their own controls and are counted separately.

Keep the clip ID when a case moves. The link beside a row heading targets the current example
(e.g. `#case-C13`) and keeps it playing. A regular row link cycles through the examples.
When renaming a row, preserve its former anchor in `oldRows` in `assets/app.js`.

## Adding a case

1. Put its cuts in `media/cut/`, named by the case ID.
2. Add its sizes to `data/cuts.json` and its text to `data/site.js` (`world`, and `hero` if it is
   one of the teaser videos). A new row also needs a place in a part of `apps`.
   The row "Heuristic world model" is `acts` in `data/site.js`: each case names a world by `id` and `style` (its
   films are in `media/world/<id>-<style>/`), and its `law` is a line copied from that world's rules.
   If only SAM 3 point prompts are available, use `kind: "prompts"` with the normalized positive
   points from that frame. Label these as prompt points in the teaser.
   A teaser case needs, in `media/cut/`: `<ID>-first.mp4` (what the first step plays) and `-first.jpg` (its
   last frame, with corresponding tracks in `data/outlines.json`), `-draft.jpg` and `-final.jpg` (the program's
   draft and the result at that frame), `-render.mp4` (noise over the draft, clearing to the result),
   `-ours.mp4` (the result, unless the case names a `film`), `-loop.mp4` and `-loop.jpg` (its button), and
   `stage` in `data/cuts.json`: the frame size and the seconds of `first` and `ours`.
3. Mirror the row titles, order, clips and input modes in `data/sources/cases.json`.
   Record the source revision, paired outputs and program lines.
   Choose a run with the recorded Astra enhancement and an active guided render.
4. Run the verification command above with `--write`, then `node tools/audit.mjs`.
5. Run `node tools/bump.mjs`.

## Circles on a comparison

A red and a blue circle are drawn into a case's comparison clip (and a green one into its original video)
only when the difference sits in one small place that is easy to miss: a bulb at the edge of the frame,
keys in a dark room, a ball among clutter. When the difference fills the frame, or the circle would only
ring the subject, the clip carries none. `comparison.circles` in `data/sources/cases.json` records the
choice for each case.
`python3 tools/plain-cut.py RAW_ROOT ID` cuts a clip without circles from the raw results.

Each gallery clip and still has a `?v=<rev>` from `data/cuts.json`. The revision covers all the
case’s media, including its input and teaser when present.

## Weight

GitHub Pages serves at most 1 GB per site. `node tools/audit.mjs` prints the weight of each folder and how
much of that limit is used, and lists media that nothing uses any more (`--unused` names the files).

Git keeps every old version of a video. Replacing a film adds its full size to the repository for good,
so re-encode a film only when it is final, and prefer adding a new file to rewriting an existing one.

## Preview

Any static server works, for example `python3 -m http.server 8000`, then open http://localhost:8000/.
