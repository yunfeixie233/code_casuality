/* Paired Hugging Face outputs plus the original thermal handprint from 3c24295. See data/sources/cases.json for sources and program lines. */
window.SITE = {
  // The benchmarks, drawn as one radar. A row is a benchmark (with core causal/physics/completion metric),
  // the frozen model's score, the score with the method, the top of the scale, and an optional unit suffix.
  // The key under the radar takes the two names from NAMES, NOTES and AUTHOR in assets/app.js.
  bench: {
    title: "Consistent gains across nine benchmarks",
    rows: [
      ["World Models’ Last Exam", 58.37, 70.54, 100],
      ["VBVR-Pro", 73.68, 85.77, 100],
      ["PCVE-RigidBench (PES)", -0.0967, 0.8153, 1],
      ["PhyCoVE (Full, PSNR)", 9.78, 31.62, 40, " dB"],
      ["PhyCoVE (Real)", 12, 28, 100],
      ["Sci-VBench (SCC)", 2.702, 3.156, 5],
      ["RBench (Task Comp.)", 41.5, 51.5, 100],
      ["CoW-Bench", 81.43, 87.14, 100],
      ["Physics-IQ Verified", 49.81, 53.52, 100],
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
          { id: "world-rows", rows: ["water-air", "particles-mechanics-heat", "simulation", "dynamics", "solids", "fluids", "thermal", "waves", "optics", "fields", "chemistry", "sim", "reasoning", "manipulation"] }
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
    { id: "water-air", title: "Water and air", clips: [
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
    { id: "particles-mechanics-heat", title: "Particles, mechanics and heat", clips: [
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
        { id: "S03", chip: "Residual heat", ask: "Lift a warm hand from the desk",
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
      id: "editing", title: "General editing",
      clips: [
        { id: "H09", edit: true, chip: "Object removal", ask: "Remove the dog and leave the red blanket still",
          law: ["Sample the exposed red fleece.", "fleece = texture(5,258,131,472,37,1.0)"],
          base: "The dog stays on the sofa and keeps scratching the blanket.",
          ours: "The dog disappears. The red blanket lies still across the seat." },
        { id: "H02", edit: true, chip: "Clothing recolor", ask: "Change the yellow dress to navy",
          law: ["Change only the selected dress pixels.", "draft_roi[changed] = out[changed]"],
          base: "The dress changes, but a close-up cuts both colleagues out of the shot.",
          ours: "The dress turns navy and all three presenters stay in view." },
        { id: "H03", edit: true, chip: "Selective focus", ask: "Remove one worker and blur the machinery",
          guidedNote: "Pixel-editing program",
          law: ["Blur the distant machinery.", "far = background_blur(11.0)"],
          base: "Both men disappear and the equipment stays in focus.",
          ours: "The speaker stays sharp. The man in white is gone and the machinery blurs." },
        { id: "H08", edit: true, chip: "Background swap", ask: "Put the presenter in a digital command center",
          law: ["Keep the presenter’s motion in every frame.", "draft[t][keep]=frames[t][keep]"],
          base: "The animated displays fill the frame and the presenter disappears.",
          ours: "The presenter sweeps her hand to the left as the charts move behind her." },
        { id: "H07", edit: true, chip: "Object insertion", ask: "Add black cat-eye sunglasses",
          law: ["Follow the tilt and position of her head.", "tx,ty,angle,scale = motion[t]"],
          base: "The camera cuts to a close-up that crops out her hair and blazer.",
          ours: "The glasses follow her eyes. Her hair and white blazer stay in view." }
      ]
    },
    {
      id: "sim", title: "Counterfactual",
      clips: [
        { id: "N01", chip: "Riderless pedaling", ask: "Make a bicycle pedal itself",
          law: ["Keep the two pedals half a turn apart.", "near,far=O+vec,O-vec"],
          base: "A cyclist appears and pumps the pedals.",
          ours: "The pedals turn in opposite positions with nobody on the bike." },
        { id: "N07", chip: "Reverse gravity", ask: "Make wine flow back up",
          law: ["Curve the stream back toward the rim.", "yy = lip+dep*(2.*q-q*q)"],
          base: "The wine collects at the bottom and the glass fills up.",
          ours: "The stream turns upward and escapes over the rim." },
        { id: "N03", chip: "Cloned books", ask: "Fill the shelf with copies of one book",
          law: ["Space the books one spine apart.", "positions = [start+j*pitch for j in range(n+1)]"],
          base: "One book tips over and its pages fan out across the shelf.",
          ours: "A row of identical books grows one copy at a time." },
        { id: "N06", chip: "Self-repair", ask: "Make a split apple whole again",
          law: ["Read the split in reverse.", "s = T - 1 - t"],
          base: "The apple splits open and the pale core stays exposed.",
          ours: "The two halves fuse into a whole apple with unbroken red skin." },
        { id: "N08", chip: "Passing through solids", ask: "Drop a glass through a solid table",
          law: ["Continue the fall through the tabletop.", "y = y0+v0*dt+0.5*gravity*dt*dt"],
          base: "The glass wobbles and settles on top of the table.",
          ours: "The glass falls below the tabletop without leaving a hole." }
      ]
    },
    {
      id: "reasoning", title: "Mathematics and algorithms",
      clips: [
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
          ours: "The shapes turn and slide into the five fixed outlines." },
        { id: "V06", chip: "Algebra", ask: "Solve the quartic equation step by step",
          law: ["Write each step progressively from left to right.", "edge=left+(right-left)*f"],
          base: "The substitution turns into (y − 3)(y − 1)(y − 9)(x − 6) = 7 and stops.",
          ours: "Every line writes out cleanly to the three roots x = −6, −6 ± √10." }
      ]
    },
    {
      id: "dynamics", title: "Dynamics",
      clips: [
        { id: "C13", chip: "Domino effect", ask: "Hit the first domino with the rotating stick",
          law: ["Push the first domino to the left.", "b.apply_force_at_world_point((-force,0.),point)"],
          base: "The platform slides behind the row. All six dominoes stay upright.",
          ours: "The purple domino tips first. The other five fall in order, ending with yellow." },
        { id: "C14", chip: "Launch angle", ask: "Fire three shots at the same speed from different angles",
          law: ["Split the same speed into two components.", "vx=speed*math.cos(a); vy=-speed*math.sin(a)"],
          base: "The arcs reach nearly the same height.",
          ours: "The steepest shot goes highest. The middle angle sends the ball farthest." },
        { id: "C03", edit: true, chip: "Ramp motion", ask: "Remove the ball resting on the table",
          law: ["Move the remaining ball along the table.", "x+=vx*h"],
          base: "A second orange ball appears just as the first one leaves the ramp.",
          ours: "Only the ball from the ramp crosses the table." },
        { id: "L03", chip: "Free fall", ask: "Release two balls at the same height",
          law: ["Use one height for both balls.", "y=vertical(float(t))"],
          base: "The ball pushed off the table lags behind the one dropped straight down.",
          ours: "Both balls reach the floor at nearly the same time." },
        { id: "C02", edit: true, chip: "Bottle impact", ask: "Remove the falling red-capped bottle",
          law: ["Restore the edges of the upright objects.", "draft[t][edge] = still[edge]"],
          base: "The red-capped bottle still strikes the cup and knocks it over.",
          ours: "The falling bottle is gone and the cup stays upright." }
      ]
    },
    {
      id: "solids", title: "Solid mechanics",
      clips: [
        { id: "E12", chip: "Overhang stability", ask: "Release the blue block on the overhang",
          law: ["Apply gravity to the blocks.", "space.gravity=(0.,-24800.)"],
          base: "The stack stays upright even with the weight past the red support.",
          ours: "The yellow and blue blocks topple together. The red block stays upright." },
        { id: "L08", edit: true, chip: "Static friction", ask: "Increase friction eightfold as the toy car climbs",
          law: ["Multiply the friction coefficient by eight.", "mu = 8.0*mu0"],
          base: "The view changes to a dark track. The car keeps moving toward the camera.",
          ours: "The car slows near the top and stays on the original ramp." },
        { id: "L05", chip: "Springs in series", ask: "Connect two springs end to end",
          law: ["Split the available length between springs.", "length=(end-start-(n-1)*middle)/n"],
          base: "The two springs pull apart and a second weight appears on the right.",
          ours: "The two springs stretch in a single chain with one weight at the bottom." },
        { id: "C11", edit: true, chip: "Sliding friction", ask: "Make the towel slip off the cabinet door",
          law: ["Reduce friction to one percent.", "mu = .48*.01"],
          base: "The towel stays draped over the door as it closes.",
          ours: "The towel slips free and folds into a pile on the floor." },
        { id: "L07", chip: "Sand compaction", ask: "Lower one weight onto sand and drop another of equal mass",
          law: ["Keep each plate at a fixed thickness.", "top = bottom-thickness"],
          base: "Both plates sink into the sand until little of either is visible.",
          ours: "Both plates remain intact. The impact compacts the sand more deeply in B." }
      ]
    },
    {
      id: "fluids", title: "Fluid mechanics",
      clips: [
        { id: "F12", chip: "Funnel flow", ask: "Open the water and sand funnels together",
          law: ["Update both levels as the funnels drain.", "hw=float(wh(s)); vs=max(0.,V0-Qs*s)"],
          base: "Water and sand pour out, yet both funnels stay nearly full.",
          ours: "The water runs out first. The sand keeps flowing as the pile grows." },
        { id: "F13", chip: "Communicating vessels", ask: "Let the oil settle in four connected tubes",
          law: ["Average the four starting heights.", "equilibrium = float(initial.mean())"],
          base: "Three levels rise while the first barely drops. All four end above 50 cm on the original scale.",
          ours: "The high column feeds the lower ones. All four settle near 31.5 cm." },
        { id: "F09", chip: "Overflow", ask: "Keep pouring into a full glass",
          law: ["Grow the puddle as more liquid spills.", "target_area = total/8.5"],
          base: "The drink rises above the rim, but the tray stays dry.",
          ours: "The drink runs down the glass and spreads across the tray." },
        { id: "D01", chip: "Capillary rise", ask: "Compare capillary rise in water and oil",
          law: ["Advance the capillary front under Washburn’s law.", "h = np.sqrt(h*h+K*dt*max(0.,1.-h/limit))"],
          base: "Both paper strips barely wick, then turn dry white again.",
          ours: "Blue water climbs near the top while viscous oil rises more slowly." }
      ]
    },
    {
      id: "thermal", title: "Thermal physics",
      clips: [
        { id: "T01", chip: "Flame quenching", ask: "Lower a lit match into a glass of water",
          law: ["Fade the flame on contact.", "extinguish=float(smooth((t-contact+1)/2.))"],
          base: "The flame grows brighter as the match sinks deeper into the water.",
          ours: "The flame goes out as the tip enters the water and stays out." },
        { id: "T18", chip: "Dissolving rate", ask: "Drop identical fizzing tablets into ice water and hot water",
          law: ["Shorten the lifetime in hot water.", "life = 10.0 if hot else 44."],
          base: "Both tablets rise back up and stay almost the same size.",
          ours: "The tablet in hot water dissolves first. A piece remains at the bottom of the cold glass." },
        { id: "T17", chip: "Honey viscosity", ask: "Pour warm and chilled honey side by side",
          law: ["Delay contact with the plate.", "contact=float(smooth((f-109.)/5.))"],
          base: "Both streams reach the plate in quick succession.",
          ours: "The warm honey spreads into a pool while the chilled honey still hangs from the spoon." },
        { id: "D02", chip: "Film boiling", ask: "Drop water onto a 250 °C pan",
          law: ["Drive the bead smoothly across the vapor film.", "ax = 42.-.55*(x-620.)-.24*vx+24.*math.sin(3.7*s+.3)"],
          base: "The drop stays near the center of the pan.",
          ours: "The drop beads up and glides across the hot surface." }
      ]
    },
    {
      id: "waves", title: "Mechanical waves",
      clips: [
        { id: "W09", chip: "Vibrating jet", ask: "Play a low tone through a speaker with a water tube attached",
          law: ["Carry the sideways motion downstream.", "oscillation = amplitude*shutter*(q+age*dq)"],
          base: "The stream keeps a smooth arc.",
          ours: "A series of bends travels down the stream." },
        { id: "W11", edit: true, chip: "Boat wake", ask: "Replace the splashing waves beside the boat with calm water",
          guidedNote: "Pixel-editing program",
          law: ["Reduce the wave amplitude.", "wave *= 0.42"],
          base: "The boat disappears. The scene changes to a lake at sunset.",
          ours: "Small ripples replace the spray. The hull and the tree-lined shore stay in view." },
        { id: "W01", chip: "Standing waves", ask: "Hold two flame peaks in place",
          law: ["Set the wave at each gas jet.", "mode = np.sin(2*np.pi*coord/wavelength)"],
          base: "The wave slides along the tube, lifting the flames in the middle.",
          ours: "The middle flames stay short between two fixed peaks." },
        { id: "W06", chip: "Rising pitch", ask: "Raise the pitch at a fixed amplitude",
          law: ["Draw every peak at the same height.", "ys = cy-amplitude*np.cos(phase)"],
          base: "The peaks grow so tall that they almost touch the top of the screen.",
          ours: "The peaks move closer together and stay at their original height." }
      ]
    },
    {
      id: "optics", title: "Optics",
      clips: [
        { id: "W08", chip: "Critical angle", ask: "Trace four beams as they turn at the water surface",
          law: ["Find the critical angle for water and air.", "critical=math.asin(na/nw)"],
          base: "The pink beam swings beneath the surface and stays underwater.",
          ours: "The pink beam first reflects inside the water, then emerges into the air." },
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
      id: "fields", title: "Electricity and magnetism",
      clips: [
        { id: "L06", chip: "Conductivity", ask: "Compare pure water and salt water",
          law: ["Keep the bulb beside pure water dark.", "put(t,x0,y0,unlit,a,0.24)"],
          base: "The left bulb glows even though pure water barely conducts.",
          ours: "Only the salt water conducts enough current to light its bulb." },
        { id: "B06", chip: "Magnetic braking", ask: "Release a magnet and a plain puck on a copper ramp",
          law: ["Set how far each puck travels down the ramp.", "uv = start+(end-start)*f"],
          base: "Both pucks slide almost side by side.",
          ours: "The silver puck lags as the white puck speeds up." },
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
      id: "chemistry", title: "Chemistry",
      clips: [
        { id: "M07", chip: "Dye bleaching", ask: "Bubble gas through pink fuchsin solution",
          law: ["Fade the dye as gas dissolves.", "dye*=np.exp(-.078*dissolved)"],
          base: "The liquid bubbles but still looks pink at the end.",
          ours: "The pink color fades until the liquid is nearly clear." },
        { id: "M08", chip: "Milk curdling", ask: "Stir vinegar into warm milk",
          law: ["Form curds where the acid builds up.", "coag += (1.-coag)*smoothstep(.32,.93,acid)*.047"],
          base: "The milk stays mostly smooth as the spoon moves through it.",
          ours: "Small white curds appear in the pale yellow liquid." },
        { id: "D04", chip: "Iodine vapor", ask: "Add water to aluminum and iodine powder",
          law: ["Advect and diffuse violet iodine gas upward.", "vapor=sat(blur(vapor,1.8)*.982+.19*emission)"],
          base: "The powder stays dark. No visible vapor rises.",
          ours: "A violet plume rises from the powder and spreads above the dish." },
        { id: "M03", chip: "Redox indicator", ask: "Shake a yellow indicator solution",
          law: ["Estimate oxygen uptake from shaking.", "oxygen += .19*(float(drive[t])-oxygen)"],
          base: "The liquid sloshes up the glass and stays yellow.",
          ours: "The liquid turns red as the flask is shaken." }
      ]
    },
    {
      id: "simulation", title: "Microscopic dynamics",
      clips: [
        { id: "M01", chip: "Methane structure", ask: "Build a methane molecule",
          baselineNote: "Original image-to-video prompt",
          law: ["Fold the flat bonds into a tetrahedron.", "dirs = planar*(1.0-fold)+tetra*fold"],
          base: "The outer atoms turn into nitrogen, labeled N, and acquire extra bonds.",
          ours: "Four hydrogens, labeled H, each bond to the same carbon." },
        { id: "S04", chip: "Hydrogen bonds", ask: "Identify valid hydrogen bonds between ammonia and water",
          law: ["Trace the covalent donor and intermolecular hydrogen bond on each pair.", "dots((239,209),(195,185),ease(t,18,32),violet,4,3.6)"],
          base: "No bond is marked and garbled text appears below both unchanged diagrams.",
          ours: "Covalent O-H and N-H donors and dashed hydrogen bonds highlight cleanly, confirming both structures are valid." },
        { id: "T15", chip: "Heat flow", ask: "Compare heat flow through rock wool, steel and wood",
          law: ["Advance each column at its own speed.", "origin = first_tip - speeds[p]*t"],
          base: "All three sets of arrows rise at nearly the same speed.",
          ours: "The arrows rise fastest over steel, slower over wood and slowest over rock wool." },
        { id: "S05", chip: "Triple bond", ask: "Show how a carbon–carbon triple bond forms in acetylene",
          baselineNote: "Original image-to-video prompt",
          law: ["Form the second π bond between the carbons.", "pi2=ease(t,91,108)"],
          base: "The orbitals rotate, but the two carbons never join.",
          ours: "Two carbons join in a straight line with a hydrogen at each end." },
        { id: "S06", chip: "Benzene isomers", ask: "Enumerate the benzene-ring isomers of benzyl alcohol",
          law: ["Enumerate the ether and all three symmetry-distinct cresol positions.", "for j,(cx,start,name,loc) in enumerate((('o-Cresol',...),('m-Cresol',...),('p-Cresol',...)))"],
          base: "An impossible fused polycyclic nitrogen scaffold replaces the isomers.",
          ours: "Anisole and ortho-, meta- and para-cresol draw in order beside stationary benzyl alcohol." },
        { id: "S07", chip: "Xylem dye uptake", ask: "Reveal scattered vascular bundles in a maize stem",
          law: ["Scatter monocot vascular bundles smaller toward the rim and stain paired xylem vessels.", "sz=(.083-.045*radius**1.55)*rng.uniform(.71,1.2)"],
          base: "The cut stem displays a single ring of radial citrus-like wedges.",
          ours: "Scattered monocot vascular bundles appear across the cross-section with red dye inside the xylem." }
      ]
    },
    {
      id: "manipulation", title: "Robotics",
      clips: [
        { id: "E15", chip: "Toss and catch", ask: "Toss a bowl, turn it 180°, catch it and set it down",
          law: ["Turn halfway before the catch.", "theta=math.pi*u"],
          base: "The bowl tips nearly vertical and most of it leaves the frame.",
          ours: "The bowl stays level as the orange tab turns from right to left." },
        { id: "E19", chip: "Sweep and empty", ask: "Sweep the trash into the dustpan, then empty it into the bin",
          baselineNote: "Original RBench prompt",
          law: ["Tip the dustpan over the bin.", "tip=ease(91,103,t)"],
          base: "The broom carries the trash to the bin. The dustpan stays on the floor.",
          ours: "The left gripper lifts the dustpan and tips the trash into the bin." },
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
        ours: "The AK-47 lands the 1-tap headshot, whips right, and spray-transfers both enemies." }
    ]
  },

  films: [
    ["H09", "Remove the dog and leave the red blanket still"],
    ["H02", "Change the yellow dress to navy"],
    ["H03", "Remove one worker and blur the machinery"],
    ["H08", "Put the presenter in a digital command center"],
    ["H07", "Add black cat-eye sunglasses"],
    ["N01", "Make a bicycle pedal itself"],
    ["N07", "Make wine flow back up"],
    ["N03", "Fill the shelf with copies of one book"],
    ["N06", "Make a split apple whole again"],
    ["N08", "Drop a glass through a solid table"],
    ["V01", "Color only the three-way overlap"],
    ["V08", "Visit the tree level by level and record each number"],
    ["V02", "Trace one path through the maze"],
    ["V04", "Move each shape onto its outline"],
    ["V06", "Solve the quartic equation step by step"],
    ["C13", "Hit the first domino with the rotating stick"],
    ["C14", "Fire three shots at the same speed from different angles"],
    ["C03", "Remove the ball resting on the table"],
    ["L03", "Release two balls at the same height"],
    ["C02", "Remove the falling red-capped bottle"],
    ["E12", "Release the blue block on the overhang"],
    ["L08", "Increase friction eightfold as the toy car climbs"],
    ["L05", "Connect two springs end to end"],
    ["C11", "Make the towel slip off the cabinet door"],
    ["L07", "Lower one weight onto sand and drop another of equal mass"],
    ["F12", "Open the water and sand funnels together"],
    ["F13", "Let the oil settle in four connected tubes"],
    ["F09", "Keep pouring into a full glass"],
    ["D01", "Compare capillary rise in water and oil"],
    ["D03", "Pour oil and food coloring into water"],
    ["T01", "Lower a lit match into a glass of water"],
    ["T18", "Drop identical fizzing tablets into ice water and hot water"],
    ["T17", "Pour warm and chilled honey side by side"],
    ["D02", "Drop water onto a 250 °C pan"],
    ["S03", "Lift a warm hand from the desk"],
    ["W09", "Play a low tone through a speaker with a water tube attached"],
    ["W07", "Increase the vibration frequency of a plate covered in salt"],
    ["W11", "Replace the splashing waves beside the boat with calm water"],
    ["W01", "Hold two flame peaks in place"],
    ["W06", "Raise the pitch at a fixed amplitude"],
    ["W08", "Trace four beams as they turn at the water surface"],
    ["W02", "Turn a polarizer over a white screen"],
    ["B03", "Illuminate a draining soap film with white light"],
    ["W04", "Dip a clear rod into oil"],
    ["W03", "Bend a beam in a negative-index slab"],
    ["L06", "Compare pure water and salt water"],
    ["B06", "Release a magnet and a plain puck on a copper ramp"],
    ["B07", "Rub a balloon on hair and release it against a wall"],
    ["B10", "Bring two magnets near iron filings suspended in water"],
    ["L02", "Bring a charged comb near running water"],
    ["M07", "Bubble gas through pink fuchsin solution"],
    ["M09", "Add a pH indicator to three milk samples"],
    ["M08", "Stir vinegar into warm milk"],
    ["D04", "Add water to aluminum and iodine powder"],
    ["M03", "Shake a yellow indicator solution"],
    ["M01", "Build a methane molecule"],
    ["S04", "Identify valid hydrogen bonds between ammonia and water"],
    ["T15", "Compare heat flow through rock wool, steel and wood"],
    ["S05", "Show how a carbon–carbon triple bond forms in acetylene"],
    ["S06", "Enumerate the benzene-ring isomers of benzyl alcohol"],
    ["S07", "Reveal scattered vascular bundles in a maize stem"],
    ["E15", "Toss a bowl, turn it 180\u00b0, catch it and set it down"],
    ["E19", "Sweep the trash into the dustpan, then empty it into the bin"],
    ["E07", "Roll dough with two grippers"],
    ["E02", "Turn the chair 180 degrees"],
    ["E13", "Put the pink flowers in the vase"]
  ]
};
