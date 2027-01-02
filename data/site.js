/* See data/sources/cases.json for paired outputs and data/sources/prompts.json for verified H3 prompt records. */
window.SITE = {
  // The benchmarks, drawn as one radar. A row is a benchmark (with core causal/physics/completion metric),
  // the frozen model's score, the score with the method, the top of the scale, and an optional unit suffix.
  // The key under the radar takes the two names from NAMES in assets/app.js.
  bench: {
    title: "Consistent gains across ten benchmarks",
    rows: [
      ["World Models’ Last Exam", 58.37, 70.54, 100],
      ["WorldReasonBench", 15.70, 58.07, 100],
      ["VBVR-Pro", 73.68, 85.77, 100],
      ["PCVE-RigidBench (PES)", -0.0967, 0.8153, 1],
      ["PhyCoVE (Full, Joint)", 2.08, 37.17, 100],
      ["PhyWorldBench", 33.33, 49.52, 100],
      ["Sci-VBench (SCC)", 2.702, 3.156, 5],
      ["RBench (Task Comp.)", 41.5, 51.0, 100],
      ["CoW-Bench", 81.43, 87.14, 100],
      ["CoVEBench (IFS)", 77.53, 90.24, 100],
    ],
  },
  // Detailed per-benchmark metric tables at the end of the page (excluding Physics-IQ).
  benchDetails: {
    title: "Detailed benchmark results",
    lede: "Per-benchmark metric breakdowns comparing frozen MiniMax-H3 against Code as Causality under each benchmark’s official evaluator.",
    tables: [
      {
        title: "WorldReasonBench",
        cap: "Official open-ended QA & process-aware score (%), Qwen/Qwen3.5-27B, on 76 videos (385 questions)",
        cols: ["Overall", "Quant. Math", "Spatial Geo.", "Reasoning", "Temporal", "Hard", "Weighted"],
        fmt: [2, 2, 2, 2, 2, 2, 2],
        rows: [
          { label: "MiniMax-H3", vals: [15.70, 12.63, 18.77, 10.53, 5.26, 9.21, 15.66] },
          { label: "Code as Causality", ours: true, vals: [58.07, 70.70, 45.44, 63.16, 40.13, 60.53, 58.92] },
        ],
      },
      {
        title: "PhyCoVE (Full)",
        cap: "Official GPT-6 Astra judge (Joint Pass %, EA / PC 1 to 5) and Kinetics-400 I3D visual fidelity, on 530 matched counterfactual videos",
        cols: ["Joint Pass (%)", "Edit Acc.", "Phys. Consist.", "FVD ↓", "PSNR (dB)", "SSIM", "LPIPS ↓"],
        lower: [3, 6],
        fmt: [2, 2, 2, 1, 2, 3, 3],
        rows: [
          { label: "MiniMax-H3", vals: [2.08, 1.39, 4.73, 1178.6, 9.78, 0.257, 0.749] },
          { label: "Code as Causality", ours: true, vals: [37.17, 3.55, 4.35, 52.5, 31.61, 0.951, 0.059] },
        ],
      },
      {
        title: "CoVEBench",
        cap: "Official Qwen3.5-122B subjective evaluation (%) and objective video metrics, on 626 videos",
        cols: ["IFS", "UAS", "VRS", "SEM", "MSM", "AES", "VQR"],
        fmt: [2, 2, 2, 2, 3, 3, 3],
        rows: [
          { label: "MiniMax-H3 (PE)", vals: [77.53, 59.44, 80.58, 97.10, 0.650, 4.995, 4.249] },
          { label: "Code as Causality", ours: true, vals: [90.24, 71.40, 81.80, 94.18, 0.700, 4.950, 4.065] },
        ],
      },
      {
        title: "VBVR-Pro",
        cap: "Official visual reasoning accuracy (%), across In-Domain, Out-of-Domain, and all five categories, on 500 videos",
        cols: ["Overall", "In-Domain", "Out-of-Domain", "Abstraction", "Perception", "Spatiality", "Transform.", "Knowledge"],
        fmt: [2, 2, 2, 2, 2, 2, 2, 2],
        rows: [
          { label: "MiniMax-H3 (PE)", vals: [73.68, 67.99, 79.37, 78.14, 77.80, 72.27, 74.60, 61.51] },
          { label: "Code as Causality", ours: true, vals: [85.77, 80.84, 90.71, 86.80, 90.74, 85.56, 86.33, 74.92] },
        ],
      },
      {
        title: "PCVE-RigidBench",
        cap: "Official rigid-body physics editing score (PES), trajectory error (TE), mask IoU, and visual fidelity, on 129 videos",
        cols: ["Removal PES", "Mean PES", "TE (px) ↓", "Mask IoU", "PSNR (dB)", "SSIM", "LPIPS ↓"],
        lower: [2, 6],
        fmt: [3, 3, 1, 3, 2, 3, 3],
        rows: [
          { label: "MiniMax-H3", vals: [-0.097, -0.252, 180.0, 0.119, 6.89, 0.149, 0.833] },
          { label: "Code as Causality", ours: true, vals: [0.815, 0.669, 40.5, 0.616, 34.11, 0.970, 0.041] },
        ],
      },
      {
        title: "PhyWorldBench (Anti-Physics)",
        cap: "Official 8-frame CAP evaluation (%), GPT-4o, on 105 counterfactual anti-physics prompts",
        cols: ["CAP (Both)", "Objects & Events", "All Standards"],
        fmt: [2, 2, 2],
        rows: [
          { label: "MiniMax-H3", vals: [33.33, 54.29, 35.24] },
          { label: "Code as Causality", ours: true, vals: [49.52, 72.38, 51.43] },
        ],
      },
      {
        title: "Sci-VBench",
        cap: "Official scientific phenomenon score (0 to 5) and visual quality (VT, 0 to 1), Qwen3.5-397B, on 150 videos",
        cols: ["Overall", "Causal (SCC)", "Physical (PG)", "Scene (SC)", "Visual (VT)"],
        fmt: [3, 3, 3, 3, 3],
        rows: [
          { label: "MiniMax-H3 (PE)", vals: [3.393, 2.702, 3.651, 3.229, 0.747] },
          { label: "Code as Causality", ours: true, vals: [3.568, 3.156, 3.833, 3.309, 0.744] },
        ],
      },
      {
        title: "CoW-Bench",
        cap: "Counterfactual world editing success (%) and physics score across all seven categories, on 140 videos (3 trials)",
        cols: ["Edit Succ.", "Physics", "Collision", "Deform.", "Fluids", "Reflect.", "Shadow", "Smoke", "Support"],
        fmt: [1, 3, 1, 1, 1, 1, 1, 1, 1],
        rows: [
          { label: "MiniMax-H3", vals: [81.4, 0.801, 80.0, 90.0, 70.0, 80.0, 80.0, 95.0, 75.0] },
          { label: "Code as Causality", ours: true, vals: [87.1, 0.859, 95.0, 85.0, 80.0, 85.0, 100.0, 75.0, 90.0] },
        ],
      },
      {
        title: "RBench",
        cap: "Official robot manipulation evaluation (%), on 50 videos",
        cols: ["Overall", "Task Comp.", "Action Exec.", "Obj. Consist.", "Manip. Consist.", "Anomaly"],
        fmt: [2, 2, 2, 2, 2, 2],
        rows: [
          { label: "MiniMax-H3 (PE)", vals: [27.05, 41.50, 25.00, 39.00, 30.00, 23.50] },
          { label: "Code as Causality", ours: true, vals: [29.60, 51.00, 25.00, 37.00, 28.00, 23.00] },
        ],
      },
      {
        title: "World Models’ Last Exam",
        cap: "Official physics benchmark evaluation (evaluate.py, %), on 40 tasks (160 videos)",
        cols: ["Overall", "Hard"],
        fmt: [2, 2],
        rows: [
          { label: "MiniMax-H3 (PE)", vals: [58.37, 38.60] },
          { label: "Code as Causality", ours: true, vals: [70.54, 62.40] },
        ],
      },
    ],
  },
  // The teaser: three tasks, up to three cases each, and the same four steps for all of them. A case names what its
  // first step shows (`input`). A world that takes keys plays its own film (`film`, under media/) and
  // shows the rules' step function instead of the Python one. Its film holds two looks of one play: the draft
  // painted from one prompt, then, past a line that sweeps across, from another. `sweep` gives the second at which
  // the line is halfway, the label from then on and the still the film ends on; `swept` is what stayed the same.
  hero: {
    stops: [["Input"], ["Track", "SAM 3"], ["Program", "coding agent"], ["Render", "frozen video model"]],
    sig: ["def edit_video(frames, ", "masks", "):"],
    agent: "edits pixels in Python",
    swept: "Same rules, same keys. Only the prompt changed.",
    // The case every visit opens on. The others follow it in a random order.
    first: "F01",
    groups: [
      { id: "video", name: "Video generation", cases: [
        { id: "H02", edit: true, chip: "Recolor", name: "Change the yellow dress to navy",
          ask: "Change the yellow dress to navy. Keep all three presenters in view.",
          input: "your video",
          tags: ["Input video", "SAM 3 tracks the dress", "The program’s draft", "Rendered by the video model"],
          steps: [["Protect the hair and exposed skin.", "protected = erode(hair_roi, k3) | erode(skin, k3)"], ["Shade the navy fabric along its folds.", "fabric = light[...,None]*navy+sheen[...,None]*satin"], ["Change only the selected dress pixels.", "draft_roi[changed] = out[changed]"]] },
        { id: "S03", chip: "Thermal", name: "Lift a warm hand from the desk",
          ask: "Show a thermal view of a hand resting on a desk, then lifting away.",
          input: "the model’s first take",
          tags: ["The hand leaves no heat trace", "SAM 3 tracks the hand", "The program’s draft", "Rendered by the same model"],
          steps: [["Calculate heat transferred by touch.", "flux = 0.46*conductance*pressure*(1.0-surface)"], ["Let heat spread into the tabletop.", "exchange = 0.32*(surface-subsurface)"], ["Show the warm print after the hand lifts.", "patch[changed] = warmed[changed]"]] },
        { id: "W07", chip: "Vibrate", name: "Increase the vibration frequency of a plate covered in salt",
          ask: "Raise the vibration frequency of a plate covered in salt.",
          input: "the model’s first take",
          tags: ["The grains form a broken ring", "SAM 3 tracks the plate", "The program’s draft", "Rendered by the same model"],
          steps: [["Evaluate the plate’s vibration at each grain.", "f,g = mode(pos,s)"], ["Move grains toward the nodal lines.", "drift = -np.sign(f)[:,None]*gunit"], ["Step every grain along its velocity.", "pos += velocity/substeps"]] }
      ] },
      { id: "world", name: "World modeling", cases: [
        { id: "E02", chip: "Robotic", name: "Turn the chair 180 degrees",
          ask: "Turn the chair 180 degrees so it faces the robot.",
          input: "the model’s first take",
          tags: ["The chair stops halfway", "SAM 3 tracks the chair", "The program’s draft", "Rendered by the same model"],
          steps: [["Set the angle for this frame.", "a=angle(t)"], ["Move the grip with the chair.", "dest=contact(t)"], ["Finish the turn at 180 degrees.", "final=render(math.pi)"]] },
        { id: "C03", edit: true, chip: "Causality", name: "Remove the ball resting on the table",
          ask: "Remove the orange ball sitting on the tabletop. Keep the ball that rolls down the ramp.",
          input: "your video",
          tags: ["Input video", "SAM 3 tracks both balls", "The program’s draft", "Rendered by the video model"],
          steps: [["Fill in the tabletop behind the ball.", "plate=p1*(1.-mix[...,None])+p0*mix[...,None]"], ["Move the remaining ball along the table.", "x+=vx*h"], ["Set its height above the surface.", "y=ground-height"]] },
        // A simulation task (`simulations` below), under its id there. Its run is two tanks, one above the other,
        // so its clips sit between two bands of their own background to fill the stage.
        { id: "F01", chip: "Fluid", name: "Flush two tanks with the outlet on opposite sides",
          ask: "Move the outlet and compare how fast fresh water replaces old water.",
          input: "the model’s first take",
          tags: ["Fresh water enters at the outlets", "SAM 3 tracks the water and the arrows", "The program’s draft", "Rendered by the same model"],
          steps: [["Push fresh water in on the left.", "a[:, inlet, 0] = inlet_speed"], ["Open the second tank’s outlet on the far wall.", "a[1, outlet, -1] = a[1, outlet, -2]"], ["Carry the old water along with the flow.", "cc = c + dt * dc"]] }
      ] },
      { id: "action", name: "Heuristic world model", cases: [
        { id: "drive", keys: true, film: "world/drive-town/sweep.mp4", name: "Drive through a town",
          sweep: { at: 4.7, tag: "New prompt: a neon boulevard at midnight", still: "world/drive-town/swept.jpg" },
          ask: "Gas, right turn, brake for the red light, left turn.",
          input: "a scene and keys", sig: ["function step(", "s", ", act) {"], agent: "writes the rules of the world",
          tags: ["The scene and the keys", "SAM 3 tracks the car", "The rules’ draft", "Prompt: a quiet town in late sun"],
          steps: [["Gas pushes the car, and the brake slows it down.", "car.v = Math.max(0, car.v + pull * DT);"], ["The car turns as far as its wheels point.", "car.h = wrap(car.h + car.v * clamp(want, -hold, hold) * DT);"], ["The light keeps its own time.", "s.light = since >= 0 && since % 20 < 12 ? \"green\" : \"red\";"]] },
        { id: "glide", keys: true, film: "world/glide-hills/sweep.mp4", name: "Glide through the rings",
          sweep: { at: 4.7, tag: "New prompt: a sea of clouds at sunset", still: "world/glide-hills/swept.jpg" },
          ask: "Roll right through the rings, then level out.",
          input: "a scene and keys", sig: ["function step(", "s", ", act) {"], agent: "writes the rules of the world",
          tags: ["The scene and the keys", "SAM 3 tracks the wing and the rings", "The rules’ draft", "Prompt: green hills in late light"],
          steps: [["Too slow, and the nose drops.", "if (wing.v < WING.stall) nose = Math.min(nose, -0.3);"], ["A banked wing turns, faster when it flies slower.", "wing.h = wrap(wing.h + G * Math.tan(wing.bank) / wing.v * DT);"], ["Warm air carries the wing up.", "const lift = off < 1 ? THERMAL.lift * (1 - off * off) : 0;"]] },
        { id: "ski", keys: true, film: "world/ski-alps/sweep.mp4", name: "Ski down a groomed run",
          sweep: { at: 4.7, tag: "New prompt: the Dolomites in alpenglow", still: "world/ski-alps/swept.jpg" },
          ask: "Tuck down the slope, carve around two gates, plow to a stop.",
          input: "a scene and keys", sig: ["function step(", "s", ", act) {"], agent: "writes the rules of the world",
          tags: ["The scene and the keys", "SAM 3 tracks the skis", "The rules’ draft", "Prompt: a clear winter morning"],
          steps: [["An edged ski carves a turn, tighter when it is slower.", "ski.h = clamp(ski.h + G * Math.tan(ski.edge) / Math.max(ski.v, SKI.least) * DT, -1.2, 1.2);"], ["The slope pulls. The air and the snow hold back.", "ski.v = Math.max(0, ski.v + (pull - hold) * DT);"], ["A gate counts when the skis pass on its outer side.", "if (gate && was < gate.d && ski.d >= gate.d && (ski.x - gate.x) * gate.side > 0) s.gates++;"]] }
      ] }
    ]
  },

  // What the method is used for, in three groups. A group has one or more parts, and a part names its rows in
  // reading order. A part lists its rows as lines, one under another: a row's name, then a button for each of
  // its cases. One row of a part has its stage open, under its line. The overview above the groups is drawn
  // from this list, a column a group: a tile for each row, or for each case where a part is one row.
  // `short` is a group's name where there is little room: in the overview and in the sidebar.
  apps: {
    title: "Downstream applications",
    lede: "One workflow for video generation, video editing, and world modeling.",
    groups: [
      { id: "video", title: ["Character and scene video", "generation and editing"], short: "Video generation and editing", parts: [
        { id: "video-rows", rows: ["generation", "editing"] }
      ] },
      { id: "world", title: ["Causal dynamics", "in world modeling"], short: "Causal dynamics in world modeling",
        lede: "Code as Causality delivers precise causal dynamics across fluids, microscopic systems, mechanics, waves, optics, fields, chemistry, counterfactuals, algorithms, and robotics, without external physics simulators or Blender. All reasoning is expressed directly in code.",
        parts: [
          { id: "world-rows", rows: ["water-air", "particles-mechanics-heat", "sim", "simulation", "dynamics", "waves", "fields", "chemistry", "reasoning", "manipulation"] }
        ] },
      // An interactive world model with action control: the worlds that take keys.
      { id: "action", title: ["Heuristic", "world model"],
        lede: ["Rules keep the world consistent.", "The video model makes it look real."], pipeline: "rules",
        parts: [
          { id: "action-rows", rows: ["actions"] }
        ] }
    ]
  },

  // These two rows use the prompts and paired films in data/simulation.json.
  // The first two values describe the two views within each video, in panel order.
  simulations: [
    { id: "water-air", title: "Fluid mechanics", clips: [
      { id: "F01", method: "OpenFOAM", chip: "Tank flushing", ask: "Move the outlet and compare how fast fresh water replaces old water.",
        views: ["Outlet on the inlet side", "Outlet on the opposite side"],
        parameters: [["Tank volume", "100 L"], ["Inlet speed", "2 mm/s"]] },
      { id: "F02", method: "OpenFOAM", chip: "Dam break", ask: "Compare how a low barrier changes the wave after a dam breaks.",
        views: ["Flat floor", "4.672 cm barrier"],
        parameters: [["Tank width", "58.4 cm"], ["Water depth", "29.2 cm"]] },
      { id: "F04", method: "OpenFOAM", chip: "Droplet splash", ask: "Drop identical water droplets from two heights and compare the splashes.",
        views: ["27 mm fall", "81 mm fall"],
        parameters: [["Drop diameter", "27 mm"], ["Pool depth", "45 mm"]] },
      { id: "A01", method: "OpenFOAM", chip: "Cylinder wake", ask: "Compare the wakes behind a round post and a square post.",
        views: ["Round post", "Square post"],
        parameters: [["Post width", "20 mm"], ["Air speed", "0.075 m/s"]] },
      { id: "A05", method: "OpenFOAM", chip: "Windbreak", ask: "Compare the wind behind a solid fence and a slotted fence.",
        views: ["Solid fence", "Three 1 mm slots"],
        parameters: [["Fence height", "10 mm"], ["Wind speed", "0.30 m/s"]] }
    ] },
    { id: "particles-mechanics-heat", title: "Solid mechanics and heat transfer", clips: [
      { id: "P04", method: "LAMMPS", chip: "Impact damping", ask: "Compare how beads bounce through two pegboards.",
        views: ["Low damping, 900 s⁻¹", "High damping, 7,800 s⁻¹"],
        parameters: [["Beads per board", "66"], ["Bead diameter", "8 mm"]] },
      { id: "M02", method: "scikit-fem", chip: "Moving load", ask: "Move the same load across two beams at different speeds.",
        views: ["104 ms crossing", "208 ms crossing"],
        parameters: [["Load", "120 kN"], ["Beam length", "8 m"]] },
      { id: "M04", method: "scikit-fem", chip: "Net tension", ask: "Drop identical balls onto nets with different tensions.",
        views: ["120 N tension", "480 N tension"],
        parameters: [["Ball mass", "1 kg"], ["Drop height", "24 cm"]] },
      { id: "T05", method: "Finite volumes", chip: "Heat diffusion", ask: "Heat a copper pan and a cast-iron pan on identical burners.",
        views: ["Copper", "Cast iron"],
        parameters: [["Power per pan", "300 W"], ["Starting temperature", "20 °C"]] },
      { id: "T01", method: "Heat equation", chip: "Heat conduction", ask: "Compare how fast heat travels up steel and wooden spoon handles.",
        views: ["Stainless steel", "Wood"],
        parameters: [["Handle length", "10 cm"], ["Water temperature", "95 °C"]] }
    ] }
  ],

  // The method as one figure. A round runs through five steps, each with one frame of the same case. The agent's
  // check may ask for one more round, and no more. `code` is the line of the recorded program the figure shows,
  // and `back` ends the loop's name where the figure is one column and cannot draw the way back. On a wide page
  // the round is a diagram: `note` is a step's sentence in the caption under it, and `marks` the words drawn on it.
  method: {
    id: "E02", ask: "Turn the chair 180 degrees",
    lede: "We combine both by steering a frozen video model with code, without retraining.",
    code: "final=render(math.pi)",
    steps: [
      { view: "first", name: "Initial video", by: "video model",
        text: "We start with a clip from the video model, or your own video for editing. Here, the room looks real, but the chair stops turning halfway." },
      { view: "track", name: "Track objects", by: "SAM 3",
        text: "The agent spots the key objects in the scene, and SAM 3 outlines and tracks each one across every frame so code can control them." },
      { view: "draft", name: "Write code", by: "coding agent",
        text: "The agent writes a short Python program to move the tracked pixels, turning the chair a full 180° and creating a rough draft video." },
      { view: "noise", name: "Redraw", by: "video model",
        text: "We add noise only inside a 3D mask: where the draft changed, on every frame. The video model redraws that region for natural lighting and leaves the rest of the room untouched." },
      { view: "check", name: "Review", by: "coding agent",
        text: "The agent compares the initial, draft, and final clips. It either accepts the result or tries one more round to adjust the code or rendering." }
    ],
    triplet: ["initial", "draft", "final"],
    verdicts: ["Accept", "One more round"],
    loop: "One more round at most", back: ", starting again at Write code",
    marks: { axis: ["latent", "pixel"], start: "random noise", encode: "encode", denoise: "denoise", decode: "decode", model: "frozen video model", own: "or your own video", tracker: "SAM 3", masks: "masks",
      draft: "draft", noise: ["add noise only inside a 3D mask:", "where the draft changed, on every frame"], again: "frozen video model redraws", out: "final video" }
  },

  // The same figure for a world that takes keys. The program is the world's rules, written once; the keys go to
  // the rules, the rules draw a draft, and the video model paints it under a prompt. `shots` are the pictures of
  // a step, the second fading in over the first: a cut of the case (media/cut/<id>-...), or a file under media/.
  // `chip` is a key in the corner of a picture, and `say` a prompt there: its kind, then the prompt. In the
  // diagram a step's `say` is not on the picture: it is a plate beside the latent line, with an arrow into the
  // denoising that runs under it. `marks` are for the diagram, as in the method: `axis` names its two lanes,
  // `encode` and `decode` the arrows that go from one lane to the other, and `denoise` what the frozen model
  // does along the latent lane.
  rules: {
    id: "drive", kind: "Scripted keys", ask: "Gas, right turn, brake for the red light, left turn",
    sig: "function step(s, act) {", code: "car.v = Math.max(0, car.v + pull * DT);",
    steps: [
      { view: "draft", name: "Write the rules", by: "coding agent", shots: ["draft.jpg"],
        text: "A coding agent writes the rules once, in code: how the car moves, when the light changes." },
      { view: "keys", name: "Press a key", by: "you", shots: ["draft.jpg"], chip: "W: gas",
        text: "Each key goes straight to the code, so the world answers at once." },
      { view: "shot", name: "Draw the draft", by: "rules", shots: ["draft.jpg"],
        text: "The code tracks the car and the light, draws each frame as a simple draft, and marks where each object is." },
      { view: "shot", name: "Paint", by: "video model", shots: ["draft.jpg", "final.jpg"], say: ["Prompt", "A quiet town in late sun"],
        text: "The video model turns the draft into a street that looks real. The marked objects get less noise, so they stay where the rules put them." },
      { view: "track", name: "Track", by: "SAM 3", shots: ["final.jpg"],
        text: "SAM 3 tracks the car in the rendered video. Comparing it against the draft measures how faithfully the video preserves the world state." },
      { view: "shot", name: "Change the prompt", by: "video model", shots: ["final.jpg", "world/drive-town/swept.jpg"], say: ["New prompt", "A neon boulevard at midnight"],
        text: "A new prompt, a new look. The rules and the keys stay the same." }
    ],
    marks: { axis: ["latent", "pixel"], encode: "encode", denoise: "denoise", decode: "decode", state: "state, every frame", act: "act", noise: ["add noise over", "the whole draft"], again: "frozen video model paints" }
  },

  // Each comparison belongs to one row, chosen by the main task or phenomenon.
  // Clip IDs are permanent media keys, independent of the row in which they appear.
  world: [
    {
      id: "generation", title: "Video generation",
      clips: [
        { id: "S03", archived: true, chip: "Residual heat", ask: "Lift a warm hand from the desk",
          law: ["Let heat spread into the tabletop.", "exchange = 0.32*(surface-subsurface)"],
          base: "The hand leaves no heat trace.",
          ours: "A warm handprint remains on the desk." },
        { id: "W07", chip: "Vibrating plate", ask: "Increase the vibration frequency of a plate covered in salt",
          law: ["Move grains toward the nodal lines.", "drift = -np.sign(f)[:,None]*gunit"],
          base: "The grains form a broken ring near the edges of the plate.",
          ours: "The grains trace a symmetric pattern across the plate." },
        { id: "W02", chip: "Polarization", ask: "Turn a polarizer over a white screen",
          law: ["Calculate how much light gets through.", "transmission = .009+.991*np.cos(angle[t])**2"],
          base: "The covered part of the screen stays white as the sheet turns.",
          ours: "The covered area darkens while the exposed corners stay bright." },
        { id: "M09", chip: "Milk acidity", ask: "Add a pH indicator to three milk samples",
          law: ["Spread the color through the milk.", "mixed=smooth(elapsed/29.)"],
          base: "All three samples stay nearly white.",
          ours: "The first sample turns green and the other two turn shades of yellow." },
        { id: "D03", chip: "Dye mixing", ask: "Pour oil and food coloring into water",
          law: ["Compute dye absorption along each vertical strand.", "amount=1-np.exp(-1.32*density-0.91*fine-0.72*diffuse)"],
          base: "A single large blue blob hangs beneath the oil.",
          ours: "Small droplets pass through the oil and leave blue streaks in the water." }
      ]
    },
    {
      id: "editing", title: "Video editing",
      clips: [
        { id: "H09", edit: true, archived: true, chip: "Object removal", ask: "Remove the dog and leave the red blanket still",
          law: ["Sample the exposed red fleece.", "fleece = texture(5,258,131,472,37,1.0)"],
          base: "The dog stays on the sofa and keeps scratching the blanket.",
          ours: "The dog disappears. The red blanket lies still across the seat." },
        { id: "H02", edit: true, archived: true, chip: "Clothing recolor", ask: "Change the yellow dress to navy",
          law: ["Change only the selected dress pixels.", "draft_roi[changed] = out[changed]"],
          base: "The dress changes, but a close-up cuts both colleagues out of the shot.",
          ours: "The dress turns navy and all three presenters stay in view." },
        { id: "H03", edit: true, archived: true, chip: "Selective focus", ask: "Remove one worker and blur the machinery",
          guidedNote: "Pixel-editing program",
          law: ["Blur the distant machinery.", "far = background_blur(11.0)"],
          base: "Both men disappear and the equipment stays in focus.",
          ours: "The speaker stays sharp. The man in white is gone and the machinery blurs." },
        { id: "H08", edit: true, archived: true, chip: "Background swap", ask: "Put the presenter in a digital command center",
          law: ["Keep the presenter’s motion in every frame.", "draft[t][keep]=frames[t][keep]"],
          base: "The animated displays fill the frame and the presenter disappears.",
          ours: "The presenter sweeps her hand to the left as the charts move behind her." },
        { id: "H07", edit: true, archived: true, chip: "Object insertion", ask: "Add black cat-eye sunglasses",
          law: ["Follow the tilt and position of her head.", "tx,ty,angle,scale = motion[t]"],
          base: "The camera cuts to a close-up that crops out her hair and blazer.",
          ours: "The glasses follow her eyes. Her hair and white blazer stay in view." }
      ]
    },
    {
      id: "sim", title: "Counterfactual",
      clips: [
        { id: "N01", chip: "Mirror image", ask: "Raise one arm while the reflection folds its arms and turns away",
          law: ["Turn the reflection away.", "away=ease(t,96,114)"],
          base: "The reflection raises an arm along with her.",
          ours: "She holds her arm up while her reflection folds its arms and turns away." },
        { id: "N07", chip: "Reversed buoyancy", ask: "Make the bowling ball float and the feather sink",
          law: ["Find how much of the ball is submerged.", "fraction=h*h*(3*radius-h)/(4*radius**3)"],
          base: "The ball plunges below the surface ahead of the feather.",
          ours: "The ball bobs high on the surface as the feather hits the bottom." },
        { id: "N03", chip: "Coin doubling", ask: "Double one coin four times to make 16 coins",
          law: ["Move each half in the opposite direction.", "c[axis] += side*distance"],
          base: "The coins stop multiplying before there are 16.",
          ours: "Four rounds of doubling leave four rows of four coins." },
        { id: "N06", chip: "Self-repair", ask: "Make the shards fly together into a seamless plate",
          law: ["Guide each shard back into place.", "pos=initial*(1-travel)+final*travel+curve"],
          base: "Cracks still run across the plate after the pieces meet.",
          ours: "The shards join in midair and the cracks disappear." },
        { id: "N08", chip: "Extra billiard balls", ask: "Split one red ball into eight on impact with the cue ball",
          law: ["Send the eight balls outward together.", "positions = center[:2]+directions*distance"],
          base: "More than eight red balls appear after the strike.",
          ours: "Eight red balls spread out in an evenly spaced ring." }
      ]
    },
    {
      id: "reasoning", title: "Mathematics and algorithms",
      clips: [
        { id: "V06", chip: "Counting", ask: "Absorb smaller groups until all 25 balls are red",
          law: ["Check the count after every merge.", "assert len(moving)==n"],
          base: "The label reads 25 while two extra groups are still on screen.",
          ours: "The count rises from 5 to 7, 13 and 25. One 5 × 5 square remains." },
        { id: "V01", chip: "Set intersection", ask: "Color only the three-way overlap",
          law: ["Find points inside all three circles.", "triple_distance = np.minimum(np.minimum(da, db), dc)"],
          base: "Red spills into two regions that each belong to only two circles.",
          ours: "Only the small patch shared by all three circles turns red." },
        { id: "V08", chip: "Tree traversal", ask: "Visit the tree level by level and record each number",
          law: ["Give each number its own position.", "x = round((312+120*i)*sx)-gw//2"],
          base: "The list repeats 2 and 6, then turns into a row of dots.",
          ours: "The list records each node once, in order from 1 to 7." },
        { id: "V02", chip: "Pathfinding", ask: "Trace one path through the maze",
          law: ["Remember how we reached each open cell.", "parent[v] = u"],
          base: "The line branches and cuts through a black wall below the start.",
          ours: "One continuous path goes around the wall and reaches the flag." },
        { id: "V04", chip: "Shape matching", ask: "Move each shape onto its outline",
          law: ["Slide the shape toward its outline.", "px = cx+(tx-cx)*travel"],
          base: "The outlines turn while all five shapes stay on the left.",
          ours: "The shapes turn and slide into the five fixed outlines." }
      ]
    },
    {
      id: "dynamics", title: "Classical mechanics",
      clips: [
        { id: "C13", chip: "Coriolis effect", ask: "Trace a ball from the center to the rim of a rotating disk",
          law: ["Find the sideways shift as the disk turns.", "track_x = cx+v0*tau*np.sin(omega*tau)"],
          base: "The red line bends sharply and draws a circle.",
          ours: "One smooth arc curves right from the center to the rim." },
        { id: "C14", chip: "Kepler’s second law", ask: "Show the areas swept out in equal times near and far from the Sun",
          law: ["Keep both sectors for comparison.", "completed = [sector(s,f) for s,f in windows]"],
          base: "The first blue sector disappears as the planet moves away.",
          ours: "Both sectors remain visible. One is short and wide, the other long and narrow." },
        { id: "C03", edit: true, chip: "Ramp motion", ask: "Remove the ball resting on the table",
          law: ["Move the remaining ball along the table.", "x+=vx*h"],
          base: "A second orange ball appears just as the first one leaves the ramp.",
          ours: "Only the ball from the ramp crosses the table." },
        { id: "E12", chip: "Connected vessels", ask: "Let the oil settle in four connected tubes",
          law: ["Find the common level from the average.", "equilibrium = float(initial.mean())"],
          base: "The oil rises above the starting average and ends at different heights.",
          ours: "All four columns settle at the starting average of 31.5 cm." },
        { id: "L05", chip: "Springs in series", ask: "Connect two springs end to end",
          law: ["Split the available length between springs.", "length=(end-start-(n-1)*middle)/n"],
          base: "The two springs pull apart and a second weight appears on the right.",
          ours: "The two springs stretch in a single chain with one weight at the bottom." }
      ]
    },
    {
      id: "chemistry", title: "Chemistry",
      clips: [
        { id: "M07", chip: "Dye bleaching", ask: "Bubble gas through pink fuchsin solution",
          law: ["Fade the dye as gas dissolves.", "dye*=np.exp(-.078*dissolved)"],
          base: "The liquid bubbles but still looks pink at the end.",
          ours: "The pink color fades until the liquid is nearly clear." },
        { id: "M03", chip: "Redox indicator", ask: "Shake a yellow indicator solution",
          law: ["Estimate oxygen uptake from shaking.", "oxygen += .19*(float(drive[t])-oxygen)"],
          base: "The liquid sloshes up the glass and stays yellow.",
          ours: "The liquid turns red as the flask is shaken." },
        { id: "D04", chip: "Iodine vapor", ask: "Add water to aluminum and iodine powder",
          law: ["Advect and diffuse violet iodine gas upward.", "vapor=sat(blur(vapor,1.8)*.982+.19*emission)"],
          base: "The powder stays dark. No visible vapor rises.",
          ours: "A violet plume rises from the powder and spreads above the dish." },
        { id: "T18", chip: "Dissolving rate", ask: "Drop identical fizzing tablets into ice water and hot water",
          law: ["Shorten the lifetime in hot water.", "life = 10.0 if hot else 44."],
          base: "Both tablets rise back up and stay almost the same size.",
          ours: "The tablet in hot water dissolves first. A piece remains at the bottom of the cold glass." },
        { id: "M08", chip: "Milk curdling", ask: "Stir vinegar into warm milk",
          law: ["Form curds where the acid builds up.", "coag += (1.-coag)*smoothstep(.32,.93,acid)*.047"],
          base: "The milk stays mostly smooth as the spoon moves through it.",
          ours: "Small white curds appear in the pale yellow liquid." }
      ]
    },
    {
      id: "waves", title: "Waves and optics",
      clips: [
        { id: "W01", chip: "Standing waves", ask: "Hold two flame peaks in place",
          law: ["Set the wave at each gas jet.", "mode = np.sin(2*np.pi*coord/wavelength)"],
          base: "The wave slides along the tube, lifting the flames in the middle.",
          ours: "The middle flames stay short between two fixed peaks." },
        { id: "W09", chip: "Vibrating jet", ask: "Play a low tone through a speaker with a water tube attached",
          law: ["Carry the sideways motion downstream.", "oscillation = amplitude*shutter*(q+age*dq)"],
          base: "The stream keeps a smooth arc.",
          ours: "A series of bends travels down the stream." },
        { id: "B03", chip: "Thin-film interference", ask: "Illuminate a draining soap film with white light",
          law: ["Find optical phase delay across the soap film.", "phase = 4.*np.pi*n*cos_inside*thickness/wavelength"],
          base: "The film shows only faint bands of color.",
          ours: "Bands of rainbow colors move down the soap film as it drains." },
        { id: "W04", chip: "Index matching", ask: "Dip a clear rod into oil",
          law: ["Blend the lower end into the surrounding oil.", "mixed = src + coverage[..., None] * (target - src)"],
          base: "The rod keeps a thick, dark outline below the oil surface.",
          ours: "The submerged end nearly disappears. The top stays visible." },
        { id: "W03", chip: "Negative refraction", ask: "Bend a beam in a negative-index slab",
          law: ["Reverse the sign of the refraction angle.", "theta = math.asin(-math.sin(incidence)/1.90)"],
          base: "The beam keeps heading down inside the slab and stops at the edge.",
          ours: "The beam angles up inside the slab and exits on a downward path." }
      ]
    },
    {
      id: "fields", title: "Electromagnetism",
      clips: [
        { id: "B06", chip: "Magnetic braking", ask: "Release a magnet and a plain puck on a copper ramp",
          law: ["Set how far each puck travels down the ramp.", "uv = start+(end-start)*f"],
          base: "Both pucks slide almost side by side.",
          ours: "The silver puck lags as the white puck speeds up." },
        { id: "L06", chip: "Conductivity", ask: "Compare pure water and salt water",
          law: ["Keep the bulb beside pure water dark.", "put(t,x0,y0,unlit,a,0.24)"],
          base: "The left bulb glows even though pure water barely conducts.",
          ours: "Only the salt water conducts enough current to light its bulb." },
        { id: "B07", chip: "Charge transfer", ask: "Rub a balloon on hair and release it against a wall",
          law: ["Leave positive charge on the hair.", "glyph(t,hp,True,alpha,8.,hair)"],
          base: "The plus signs leave the hair. A loose ring of blue symbols surrounds the balloon.",
          ours: "The hair stays positive. In each wall pair, the plus sign is closer to the balloon." },
        { id: "B10", chip: "Magnetic field lines", ask: "Bring two magnets near iron filings suspended in water",
          law: ["Increase the pull as the gap narrows.", "strength = weight*q**(-2.35)"],
          base: "Most filings stay near the surface as the magnets approach.",
          ours: "The filings gather beside each magnet, clearing the water between them." },
        { id: "L02", chip: "Electrostatics", ask: "Bring a charged comb near running water",
          law: ["Bend the stream toward the comb.", "target[t] = base+dx"],
          base: "As the comb approaches from the right, the water bends left, away from it.",
          ours: "The charged comb pulls the stream toward its teeth." }
      ]
    },
    {
      id: "simulation", title: "Microscopic dynamics",
      clips: [
        { id: "M01", chip: "Water molecule", ask: "Join two hydrogen atoms to oxygen at a bond angle of 104.5°",
          law: ["Set the bond angle of water.", "theta_eq = math.radians(104.5)"],
          base: "The three atoms line up in a nearly straight row.",
          ours: "The two hydrogen atoms form a V with oxygen at the bend." },
        { id: "S04", chip: "Cell division", ask: "Separate four pairs of sister chromatids into two daughter cells",
          law: ["Pull the two copies toward opposite poles.", "kx = cx+side*gap"],
          base: "Each new cell gets a row of intact X shapes.",
          ours: "Each X splits. Four single chromatids move to each side as the cell divides." },
        { id: "T15", chip: "Heat flow", ask: "Compare heat flow through rock wool, steel and wood",
          law: ["Advance each column at its own speed.", "origin = first_tip - speeds[p]*t"],
          base: "All three sets of arrows rise at nearly the same speed.",
          ours: "The arrows rise fastest over steel, slower over wood and slowest over rock wool." },
        { id: "S05", chip: "Electron transitions", ask: "Move an electron down two shells and emit light at each jump",
          law: ["Update the orbit at each energy change.", "radius,angle = state(t)"],
          base: "The blue electron stays on the outer ring as the waves appear.",
          ours: "The electron jumps to the middle ring and then the inner one, emitting two pulses." },
        { id: "S06", chip: "Chain reaction", ask: "Show three neutrons triggering a second round of fission",
          law: ["Send out three neutrons from each split.", "neutron(t,p,c,51.,5.9)"],
          base: "Extra gold nuclei appear and the neutron trails overlap.",
          ours: "Three nuclei split into six green fragments and release nine neutrons." }
      ]
    },
    {
      id: "manipulation", title: "Robotics",
      clips: [
        { id: "E15", chip: "Toss and catch", ask: "Toss a bowl, turn it 180°, catch it and set it down",
          law: ["Turn halfway before the catch.", "theta=math.pi*u"],
          base: "The bowl tips nearly vertical and most of it leaves the frame.",
          ours: "The bowl stays level as the orange tab turns from right to left." },
        { id: "E19", chip: "Hinged door", ask: "Open the front door of the storage box",
          law: ["Swing the door around its hinge.", "angle=math.radians(96.)*p"],
          base: "The gripper pulls the whole door off the box.",
          ours: "The door swings open and stays attached when the gripper lets go." },
        { id: "E07", chip: "Bimanual rolling", ask: "Roll dough with two grippers",
          law: ["Measure the span of the rolling pin.", "length=np.hypot(r-l,d-b)"],
          base: "A T-shaped roller turns into a straight pin during the handoff.",
          ours: "The straight pin keeps its shape as both grippers roll the dough." },
        { id: "E02", chip: "Half turn", ask: "Turn the chair 180 degrees",
          law: ["Finish the turn at 180 degrees.", "final=render(math.pi)"],
          base: "The robot stops partway through the turn, with the seat facing the camera.",
          ours: "The chair turns through 180 degrees and faces the robot." },
        { id: "E13", chip: "Grasp and release", ask: "Put the pink flowers in the vase",
          law: ["Release the stems in the vase.", "release=ease(96,104,t)"],
          base: "The robot still grips the stems when the clip ends.",
          ours: "The fingers open and the hand moves away. The flowers stay in the vase." }
      ]
    }
  ],

  // Worlds that take keys. A few rules keep the state (world/scenes/<id>.rules.js, where each `law` line is
  // copied from) and the video model paints the frames they drew: media/world/<id>-<style>/.
  acts: {
    id: "actions", title: "Heuristic world model",
    clips: [
      { id: "drive", style: "town", bytes: 11122, chip: "Drive", ask: "Gas, right turn, brake for the red light, left turn",
        law: ["Gas pushes the car. The brake and the air hold it back.", "car.v = Math.max(0, car.v + pull * DT);"],
        draft: "The rules track the car’s speed, heading, and traffic light.",
        ours: "The car takes both corners and waits at the red light." },
      { id: "glide", style: "hills", bytes: 7901, chip: "Glide", ask: "Roll right through the rings, then level out",
        law: ["A banked wing turns, faster when it flies slower.", "wing.h = wrap(wing.h + G * Math.tan(wing.bank) / wing.v * DT);"],
        draft: "The rules trade height for speed and turn the banked wing.",
        ours: "The glider banks through the same rings over sunlit hills." },
      { id: "push", style: "field", bytes: 12434, chip: "Push", ask: "Walk up, push the block right, walk around, push it back",
        law: ["Leaning on the block slows the pusher down.", "const top = leaning ? HERO.push : cmd.run ? HERO.run : HERO.walk;"],
        draft: "The rules slide and turn the block under each push.",
        ours: "A person leans on a concrete block and it moves the same way." },
      { id: "slice", style: "orchard", bytes: 11387, chip: "Slice", ask: "Swipe through each throw, let two fall whole",
        law: ["A fast swipe through a fruit splits it in two.", "act.down && was.down && len / DT >= BLADE.least"],
        draft: "The rules toss each fruit and split it along the swipe.",
        ours: "The sliced fruits fall open at the same moments in a real orchard." },
      { id: "ski", style: "alps", bytes: 6691, chip: "Ski", ask: "Tuck down the slope, carve around two gates, plow to a stop",
        law: ["Skis on their edges carve a turn, tighter when slower.", "ski.h = clamp(ski.h + G * Math.tan(ski.edge) / Math.max(ski.v, SKI.least) * DT, -1.2, 1.2);"],
        draft: "The rules track the skis’ edge angle, slope pull, and gates.",
        ours: "The skier carves around the same gates on a real mountain." },
      { id: "strike", style: "storm", bytes: 10180, chip: "Strike", ask: "Sidestep, strike twice, back away, walk up to the pit",
        law: ["A blow that lands knocks the creature back, harder each time.", "foe.slide = FOE.knock + FOE.more * (foe.hits - 1);"],
        draft: "The rules track each hit, the countdown fuse, and the crater.",
        ours: "The creature is knocked back twice, then bursts and leaves a crater." },
      { id: "shoot", style: "dust", bytes: 11806, chip: "Shoot", ask: "Peek right, 1-tap headshot, flick right, spray-transfer two",
        law: ["Mouse Δ sweeps aim across targets while each AK-47 shot kicks the barrel up.", "hero.yaw = wrap(hero.yaw + clamp(wrap(act.targetYaw - hero.yaw), -act.turnRate * DT, act.turnRate * DT));"],
        draft: "The rules track counter-strafe steps, mouse aim Δ, AK-47 recoil, and three hits.",
        ours: "The AK-47 lands the 1-tap headshot, whips right, and spray-transfers both enemies." },
      { id: "slay", style: "end", bytes: 13869, chip: "Slay", ask: "Sky-drop plunge strike, bounce back, land three sword strikes on the dragon",
        law: ["Each strike that lands drains dragon HP and triggers knockback recoil.", "dragon.hp--; dragon.recoil = 1.0;"],
        draft: "The rules track the sky-drop recoil, dragon swoops, sword hits, and collapse.",
        ours: "The warrior plunges onto the obsidian dragon, battles through the storm, and shatters it in light." },
      { id: "dash", style: "subway", bytes: 10345, chip: "Dash", ask: "Dodge left, jump the barrier, climb the ramp, leap roof to roof, slide under",
        law: ["Each lane switch snaps across the three tracks while ramps lift the runner onto train roofs.", "return TRAIN_H * clamp((dist - rampStart) / ob.rampLen, 0, 1);"],
        draft: "The rules track three lanes, oncoming trains, roof ramps, jumps, and slides.",
        ours: "The runner weaves past oncoming trains, leaps across rooftops, and slides through the dust." },
      { id: "stack", style: "jelly", bytes: 10193, chip: "Stack", ask: "Shift, rotate, fast-drop four pieces and clear the bottom row twice",
        law: ["Every full row clears and drops the entire upper stack down one level.", "const kept = s.board.filter(rw => !rw.every(v => v > 0));"],
        draft: "The rules step rigid tetrominoes on a 10 × 13 grid and clear full rows.",
        ours: "Each rigid piece becomes translucent fruit jelly that bounces on impact and pops cleanly twice." }
    ]
  }
};
