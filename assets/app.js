(() => {
  "use strict";
  const SITE = window.SITE;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The page's one version number, as index.html wrote it on this script's address.
  const BUILD = new URL(document.currentScript.src).search;
  // Every media address is built here, so the folders can move, or go to another host, in one place.
  // (The service worker only keeps copies of films that stay on this site.)
  const MEDIA = "media/";
  const revisions = new Map();
  const version = id => revisions.has(id) ? `?v=${revisions.get(id)}` : "";
  // A cut is one of the short clips and stills made for a case: media/cut/E02-first.mp4.
  const cut = (id, leaf) => `${MEDIA}cut/${id}-${leaf}` +
    (/^(cmp|src)\./.test(leaf) ? version(id) : "");
  // A film is a whole walkthrough, with a smaller copy, a poster and a thumbnail: media/films/E02-fast.mp4.
  const filmFile = (id, leaf) => `${MEDIA}films/${id}${leaf}`;
  const simulationFile = (id, record, leaf) => `${MEDIA}simulation/${id}/${leaf}?v=${record.sha256[leaf].slice(0, 12)}`;
  const NS = "http://www.w3.org/2000/svg";
  // Every prompt on the page is the same two lines: which kind it is, then the prompt.
  const kindOf = clip => clip.keys ? "Scripted keys" : clip.edit ? "Editing prompt" : "Generation prompt";
  // The two results the page compares, and the language model behind both: it rewrites the prompt for MiniMax-H3
  // and writes the editing program. They are named here once, so every column of the page and the key of the
  // benchmark chart use the same words.
  const NAMES = { base: "MiniMax-H3", ours: "Code as Causality" };
  const AUTHOR = "by GPT-6.3 Astra";
  const NOTES = { base: "Prompt Enhancement", ours: "Pixel-editing program" };

  function el(tag, props = {}, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else node.setAttribute(k, v);
    }
    node.append(...kids);
    return node;
  }

  // A word joined by a hyphen ("close-up", "cat-eye") stays on one line (.nb in the styles).
  const joined = text => text.split(/(\S*[a-z]-[a-z]\S*)/i).map((word, i) => i % 2 ? el("span", { class: "nb", text: word }) : word);

  // Text breaks between sentences before it breaks inside one. Each sentence becomes one unit (.ln in the
  // styles) that moves to the next line whole, and breaks inside only when it is wider than the line.
  function units(text) {
    const out = document.createDocumentFragment(), stop = /[.?!]\s+(?=[A-Z])/g;
    const unit = part => el("span", { class: "ln" }, ...joined(part));
    let from = 0;
    for (let hit; (hit = stop.exec(text)); from = stop.lastIndex) out.append(unit(text.slice(from, hit.index + 1)), " ");
    out.append(unit(text.slice(from)));
    return out;
  }

  if ("serviceWorker" in navigator && window.caches) {
    navigator.serviceWorker.register("./sw.js", { scope: "./", updateViaCache: "none" }).catch(() => {});
  }

  function outline(svg, shapes, size) {
    svg.setAttribute("viewBox", `0 0 ${size.w} ${size.h}`);
    const contour = points => "M" + points.map(([x, y]) => `${(x * size.w).toFixed(1)} ${(y * size.h).toFixed(1)}`).join("L") + "Z";
    svg.replaceChildren(...shapes.map((shape, i) => {
      const path = document.createElementNS(NS, "path");
      // Some archives only include SAM 3 prompt points. Show each point without inferring a boundary.
      const paths = shape.kind === "prompts"
        ? shape.points.map(([x, y]) => `M${x * size.w - 9} ${y * size.h}a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z`)
        : [shape.points, ...(shape.parts || [])].map(contour);
      path.setAttribute("d", paths.join(" "));
      path.setAttribute("pathLength", "1");
      path.style.setProperty("--i", i);
      return path;
    }));
  }

  // Use a side label when the space above an object contains a face or the stream of wine.
  // `zoom` is how much the stage enlarges a frame that is taller than the stage, and `anchor` the height
  // of the frame that stays where it is: its middle, or its lower edge.
  function labels(shapes, zoom, anchor = .5) {
    const groups = new Map();
    for (const shape of shapes) {
      const top = shape.points.reduce((a, b) => (b[1] < a[1] ? b : a));
      const xs = shape.points.map(p => p[0]);
      const entry = groups.get(shape.name) || { n: 0, x0: 1, x1: 0, y: 1, side: shape.side };
      entry.n += 1;
      entry.x0 = Math.min(entry.x0, ...xs);
      entry.x1 = Math.max(entry.x1, ...xs);
      entry.y = Math.min(entry.y, top[1]);
      groups.set(shape.name, entry);
    }
    return [...groups].map(([name, g]) => {
      const y = (anchor + (g.y - anchor) * zoom) * 100;
      const tag = el("span", { text: g.n > 1 ? `${name} × ${g.n}` : name });
      if (g.side) {
        tag.className = "beside";
        tag.style.left = (g.x1 * 100).toFixed(2) + "%";
        tag.style.top = Math.max(y, 29).toFixed(2) + "%";
      } else {
        tag.style.left = ((g.x0 + g.x1) / 2 * 100).toFixed(2) + "%";
        tag.style.top = Math.max(y, 13).toFixed(2) + "%";
      }
      return tag;
    });
  }

  /* ---------- pause and play ---------- */
  // A click or tap anywhere on a video pauses or plays every video of its set. Pressing and holding pauses too.
  // The button in the middle shows which of the two comes next. It also takes the keyboard.
  // A set can also be held without a click, for as long as something else asks: see hold().
  const HOLD = 260;
  const GLYPH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="bars" d="M8.6 5.5v13M15.4 5.5v13"/><path class="tri" d="M8 4.9c0-.8.9-1.3 1.6-.9l10.6 7.1c.6.4.6 1.4 0 1.8L9.6 20c-.7.4-1.6-.1-1.6-.9z"/></svg>';
  function pausable(tiles, stop, resume, manual = false) {
    if (still && !manual) return { paused: false, release() {}, toggle() {}, hold() {}, watch() {} };
    // `user` is a pause the reader asked for. `soft` is a hold that ends by itself.
    let user = false, soft = false, paused = false, heard = () => {};

    const buttons = tiles.map((tile, i) => {
      const button = el("button", { class: "pause", type: "button", "aria-label": "Pause these videos" });
      button.innerHTML = GLYPH;
      if (i) button.tabIndex = -1;
      let timer = 0, away = 0, press = null;

      function show(ms) {
        clearTimeout(timer);
        button.classList.add("show");
        timer = setTimeout(() => button.classList.remove("show"), ms);
      }
      function flip() {
        toggle();
        if (!paused) show(650);
      }
      tile.addEventListener("pointerdown", event => {
        // A button of its own inside the video takes its own clicks.
        if (!event.isPrimary || event.button || event.target.closest("button")) return;
        press = { x: event.clientX, y: event.clientY, touch: event.pointerType !== "mouse", moved: false, at: 0 };
        if (!paused) away = setTimeout(() => { press.at = performance.now(); flip(); }, HOLD);
      });
      tile.addEventListener("pointermove", event => {
        if (event.pointerType === "mouse" && !press) show(1600);
        if (!press || Math.hypot(event.clientX - press.x, event.clientY - press.y) < 12) return;
        press.moved = true;
        clearTimeout(away);
      });
      tile.addEventListener("pointerup", () => {
        clearTimeout(away);
        if (press && !press.moved && !press.at) flip();
        press = null;
      });
      tile.addEventListener("pointercancel", () => {
        clearTimeout(away);
        // The finger rested on the video for a moment and then scrolled the page. That is not a hold.
        if (press?.at && performance.now() - press.at < 500) set(false, soft);
        press = null;
      });
      tile.addEventListener("pointerleave", event => {
        clearTimeout(away);
        press = null;
        if (event.pointerType === "mouse") button.classList.remove("show");
      });
      // A long touch would open the browser's own menu for the video.
      tile.addEventListener("contextmenu", event => {
        if (press?.touch) event.preventDefault();
        else { clearTimeout(away); press = null; }
      });
      tile.addEventListener("dragstart", event => event.preventDefault());
      // The pointer goes through the button to the video, so only the keyboard and screen readers click it.
      button.addEventListener("click", flip);
      tile.classList.add("pausable");
      tile.append(button);
      return { button, show };
    });

    function set(byUser, bySoft) {
      const was = paused, asked = user;
      user = byUser;
      soft = bySoft;
      paused = user || soft;
      if (paused !== was) paused ? stop() : resume();
      // The button in the middle answers a click. A hold leaves the frame clear.
      if (user !== asked) buttons.forEach(({ button, show }) => {
        button.classList.toggle("on", user);
        // Paused, it soon fades to a trace, so it does not cover the frame the reader stopped to look at.
        if (user) show(1600);
        else button.classList.remove("show");
        button.setAttribute("aria-label", user ? "Play these videos" : "Pause these videos");
      });
      if (paused !== was || user !== asked) heard(paused, soft && !user);
    }
    // Playing again also ends a hold, even if what asked for it is still there.
    const toggle = () => set(!paused, false);
    return {
      get paused() { return paused; },
      release() { set(false, false); },
      toggle,
      hold(on) { set(user, on); },
      // fn(paused, held) runs on every change. `held` means nobody clicked: the set waits and will go on by itself.
      watch(fn) { heard = fn; }
    };
  }

  /* ---------- teaser ---------- */
  function hero(outlines, cuts) {
    const root = $("#how"), stage = $("#hzStage"), prompt = $("#hzAsk"), code = $(".hz-code", root);
    const first = $("#hzFirst"), render = $("#hzRender"), ours = $("#hzOurs");
    const steps = $$("#hzSteps li"), stops = $$("#hzRail li");
    // Three tasks with two or three cases each. They play as one list.
    const groups = SITE.hero.groups, cases = groups.flatMap(group => group.cases);
    const groupOf = cfg => groups.findIndex(group => group.cases.includes(cfg));
    // Every visit opens on the case `hero.first` names. The others follow in an order drawn anew each visit,
    // and the round then repeats. Picking a case by hand goes on from its place in that order.
    const order = cases.map((cfg, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const opener = cases.findIndex(cfg => cfg.id === SITE.hero.first);
    if (opener >= 0) order.unshift(...order.splice(order.indexOf(opener), 1));
    const after = i => order[(order.indexOf(i) + 1) % order.length];
    let index = order[0], visible = false, token = { live: false };
    const current = () => cases[index];
    const fillAsk = (box, cfg) => {
      $(".ask-kind", box).textContent = kindOf(cfg);
      $(".ask-text", box).replaceChildren(...joined(cfg.ask));
    };
    // The program's first line: Python for an edit, the rules' step function for a world. Its middle part
    // is what SAM 3 hands to the program, and lights up once the objects are tracked.
    const fillSig = (box, cfg) => {
      const [before, what, after] = cfg.sig || SITE.hero.sig;
      box.replaceChildren(before, el("i", { text: what }), after);
    };
    // A case takes its film from media/cut/, or names one that the page already has.
    const oursFile = cfg => cfg.film ? MEDIA + cfg.film : cut(cfg.id, "ours.mp4");

    // One size for every case, so the page below stays put when the case changes.
    const RATIO = 1280 / 704;
    stage.style.setProperty("--ar", RATIO);

    // One case takes 10 to 12 seconds, so a first look sees it through to the result.
    // The program is written from the moment a case opens, while the stage shows the input and SAM 3's tracks:
    // the input is over in little more than a second, and nobody waits for the code to start.
    // Times are milliseconds. A clip has `fit`, the seconds it may take, and `max`, the fastest it may play.
    // The first attempt and the render clip play faster than they were made, and the stage says how fast.
    // The result plays at its real speed. RENDER is the length of the render clip in seconds.
    const PACE = {
      first: { fit: 1.2, max: 4 }, hold: 150,
      track: 1100,
      key: 12, line: [300, 560], gap: 150, wipe: 600, draft: 500,
      render: { fit: 1.5, max: 2 }, ours: { fit: 6, max: 1 }, play: { fit: 7, max: 2.5 }, end: 1100
    }, RENDER = 3;
    // A result plays at its real speed. A world's play is fifteen seconds of keys, so it plays faster and says so.
    const oursPace = cfg => cfg.keys ? PACE.play : PACE.ours;
    // To try another pace, add ?pace=1.5 to the address: every part then takes 1.5 times as long.
    const tempo = Math.min(3, Math.max(.4, Number(new URLSearchParams(location.search).get("pace")) || 1));
    const ms = time => time * tempo;
    const rate = (seconds, { fit, max }) => Math.min(max, Math.max(1, seconds / fit)) / tempo;
    const typing = text => ms(Math.min(PACE.line[1], Math.max(PACE.line[0], text.length * PACE.key)));
    // How long each part of a case takes: the input, the tracks, the writing (which runs beside those two),
    // the draft coming up, and the render with the result.
    function plan(cfg) {
      const { id, steps } = cfg;
      const size = cuts[id].stage, clip = (seconds, how) => seconds * 1000 / rate(seconds, how);
      return {
        input: clip(size.first, PACE.first) + ms(PACE.hold),
        track: ms(PACE.track),
        code: steps.reduce((sum, [, line]) => sum + typing(line) + ms(PACE.gap), 0),
        draft: ms(PACE.wipe + PACE.draft),
        result: clip(RENDER, PACE.render) + clip(size.ours, oursPace(cfg)) + ms(PACE.end)
      };
    }
    let past = 0, total = 1;
    const paint = ms => cards[index].style.setProperty("--p", Math.min(1, (past + ms) / total).toFixed(4));

    // Everything runs on one clock. Pausing the teaser stops the clock, its videos and any motion under way.
    const STOP = Symbol("stop");
    let playing = null, moving = [];
    const grip = pausable([stage], () => {
      [first, render, ours, ...loops].forEach(v => v.pause());
      moving = root.getAnimations({ subtree: true }).filter(a => a.playState === "running" && !a.effect.target.closest(".pause, .hz-ctl"));
      moving.forEach(a => a.pause());
    }, () => {
      moving.forEach(a => { if (a.playState === "paused") a.play(); });
      moving = [];
      // A hold can end after the stage has left the screen. It starts again when it comes back.
      if (!visible) token.live = false;
      else if (playing) playing();
      roll();
    });

    function clock(tok, each) {
      return new Promise((res, rej) => {
        let spent = 0, last = performance.now();
        (function frame(now) {
          if (!tok.live) return rej(STOP);
          if (!grip.paused) spent += Math.min(100, Math.max(0, now - last));
          last = now;
          each(spent) ? res() : requestAnimationFrame(frame);
        })(last);
      });
    }
    async function spend(ms, tok, each) {
      await clock(tok, t => {
        const p = Math.min(1, t / ms);
        if (each) each(p);
        paint(p * ms);
        return p === 1;
      });
      past += ms;
    }
    // Time that passes beside something else, which moves the small video's bar.
    const wait = (ms, tok, each) => clock(tok, t => {
      const p = Math.min(1, t / ms);
      if (each) each(p);
      return p === 1;
    });

    // `counted` is off for a clip that plays beside something else, which moves the small video's bar.
    async function playThrough(video, seconds, speed, tok, tick, counted = true) {
      // The new clip may still be loading when a button is pressed.
      let over = false, now = 0, limit = 15000;
      const end = () => { over = true; };
      // A clip that loads again starts at its default speed, so set both.
      const pace = () => { video.defaultPlaybackRate = video.playbackRate = speed; };
      const began = () => { pace(); limit = now + ((video.duration || 6) / speed + 1.5) * 1000; };
      const play = () => { pace(); return video.play().catch(err => { if (err.name !== "AbortError") end(); }); };
      video.addEventListener("playing", began);
      video.addEventListener("ended", end);
      video.addEventListener("error", end);
      try { video.currentTime = 0; } catch (err) { /* not seekable yet */ }
      playing = play;
      play();
      try {
        await clock(tok, t => {
          now = t;
          if (counted) paint(video.currentTime * 1000 / speed);
          if (tick) tick(video.currentTime);
          return over || t > limit;
        });
        if (counted) past += seconds * 1000 / speed;
      } finally {
        if (playing === play) playing = null;
        video.removeEventListener("playing", began);
        video.removeEventListener("ended", end);
        video.removeEventListener("error", end);
      }
    }

    const ease = p => 1 - Math.pow(1 - p, 3);

    function mark(step) {
      root.dataset.step = step;
      root.style.setProperty("--s", step);
      stops.forEach((li, i) => {
        li.classList.toggle("done", i <= step);
        $("button", li).setAttribute("aria-current", i === step ? "step" : "false");
      });
      label(step);
    }

    // A clip that plays faster than it was made says so next to its label.
    // Once a world's film has swept to its second look, the label names the new prompt and what did not change.
    function label(i, speed = 1) {
      const tag = $("#hzTag"), cfg = current(), swept = i === 3 && cfg.sweep && stage.classList.contains("swept");
      tag.textContent = (swept ? cfg.sweep.tag : cfg.tags[i]) || "";
      if (speed > 1.05 && tag.textContent) tag.append(el("i", { text: `${+speed.toFixed(1)}×` }));
      if (swept) tag.append(el("small", { text: SITE.hero.swept }));
    }

    // A line of code is laid out whole from the start, so it wraps once and at an operator; typing only reveals it.
    function setCode(line, text, written = text.length) {
      const done = el("span", { class: "w" }), rest = el("span", { class: "g" });
      done.append(codeText(text, 0, written));
      rest.append(codeText(text, written, text.length));
      line.replaceChildren(done, rest);
    }

    function write(count) {
      const cfg = current();
      steps.forEach((li, i) => {
        li.classList.toggle("on", i < count);
        li.classList.remove("typing");
        setCode($("code", li), cfg.steps[i][1]);
      });
    }

    // Put every layer in the state it has once `step` is complete.
    function settle(step, shown = true) {
      [first, render, ours].forEach(v => v.pause());
      stage.style.setProperty("--stage", shown ? 1 : 0);
      ["held", "tracked", "rendering", "replay", "final", "done", "swept"].forEach(name => stage.classList.remove(name));
      stage.classList.toggle("swept", step >= 3 && Boolean(current().sweep));
      stage.classList.toggle("held", step >= 0);
      stage.classList.toggle("tracked", step === 1);
      stage.classList.toggle("final", step >= 3);
      stage.classList.toggle("done", step >= 3);
      stage.style.setProperty("--wipe", step >= 2 ? 1 : 0);
      stage.style.setProperty("--wiping", 0);
      write(step >= 2 ? 3 : 0);
      mark(step);
    }

    function load() {
      const cfg = current(), id = cfg.id, size = cuts[id].stage;
      first.poster = cut(id, "first.jpg");
      render.poster = cut(id, "draft.jpg");
      ours.poster = cut(id, "final.jpg");
      if (!still) {
        first.src = cut(id, "first.mp4");
        render.src = cut(id, "render.mp4");
        ours.src = oursFile(cfg);
        new Image().src = cut(cases[after(index)].id, "first.jpg");
      }
      $("#hzHold").src = cut(id, "first.jpg");
      $("#hzDraft").src = cut(id, "draft.jpg");
      $("#hzFinal").src = cfg.sweep ? MEDIA + cfg.sweep.still : cut(id, "final.jpg");
      // A world's film is taller than the stage and carries its keys along its lower edge, so that edge stays.
      stage.classList.toggle("low", Boolean(cfg.keys));
      $("#hzSvg").setAttribute("preserveAspectRatio", cfg.keys ? "xMidYMax slice" : "xMidYMid slice");
      outline($("#hzSvg"), outlines[id], size);
      $("#hzLabs").replaceChildren(...labels(outlines[id], RATIO * size.h / size.w, cfg.keys ? 1 : .5));
      fillAsk(prompt, cfg);
      fillSig($(".hz-sig", code), cfg);
      $(".tz-ca span", root).textContent = cfg.agent || SITE.hero.agent;
      // The four steps are the same for every case. Only what the first one takes in differs.
      stops.forEach((li, i) => {
        $("b", li).textContent = SITE.hero.stops[i][0];
        $("span", li).textContent = i ? SITE.hero.stops[i][1] : cfg.input;
      });
      steps.forEach((li, i) => { $("b", li).textContent = cfg.steps[i][0]; });
      cards.forEach((card, i) => card.setAttribute("aria-pressed", String(i === index)));
      cards.forEach(card => card.style.removeProperty("--p"));
      sets.forEach((set, i) => set.classList.toggle("on", i === groupOf(cfg)));
    }

    async function type(li, text, tok) {
      const line = $("code", li);
      setCode(line, text, 0);
      li.classList.add("on", "typing");
      await wait(typing(text), tok, p => setCode(line, text, Math.round(p * text.length)));
      li.classList.remove("typing");
    }
    // The agent writes its three lines, one after another.
    async function author(cfg, tok) {
      for (let i = 0; i < steps.length; i++) {
        await type(steps[i], cfg.steps[i][1], tok);
        await wait(ms(PACE.gap), tok);
      }
    }
    // What the stage shows meanwhile: the input plays, then SAM 3's tracks come up over its last frame.
    async function lead(from, cfg, tok) {
      const size = cuts[cfg.id].stage;
      if (from <= 0) {
        stage.classList.remove("held");
        mark(0);
        const speed = rate(size.first, PACE.first);
        label(0, speed);
        await playThrough(first, size.first, speed, tok, null, false);
        label(0);
        stage.classList.add("held");
        await wait(ms(PACE.hold), tok);
      }
      if (from <= 1) {
        mark(1);
        stage.classList.add("held", "tracked");
        await wait(ms(PACE.track), tok);
      }
    }

    async function run(from) {
      token.live = false;
      const tok = token = { live: true };
      const cfg = current(), size = cuts[cfg.id].stage, time = plan(cfg);
      // The writing starts wherever the case is picked up, so the part before the draft lasts as long as
      // the longer of the two: what the stage still has to show, or the writing.
      const shown = [time.input + time.track, time.track, 0][from] || 0, opening = Math.max(shown, time.code);
      past = from >= 3 ? Math.max(time.input + time.track, time.code) + time.draft : time.input + time.track - shown;
      total = past + (from >= 3 ? 0 : opening + time.draft) + time.result;
      try {
        settle(from - 1);
        if (from <= 2) {
          write(0);
          if (from === 2) { mark(2); label(1); }
          await Promise.all([spend(opening, tok), author(cfg, tok), lead(from, cfg, tok)]);
          mark(2);
          label(2);
          stage.classList.remove("tracked");
          stage.style.setProperty("--wiping", 1);
          await spend(ms(PACE.wipe), tok, p => stage.style.setProperty("--wipe", ease(p).toFixed(4)));
          stage.style.setProperty("--wiping", 0);
          await spend(ms(PACE.draft), tok);
        }
        mark(3);
        write(3);
        stage.style.setProperty("--wipe", 1);
        stage.classList.add("rendering");
        const quick = rate(RENDER, PACE.render);
        label(3, quick);
        await playThrough(render, RENDER, quick, tok);
        label(3);
        stage.classList.add("replay");
        const swift = rate(size.ours, oursPace(cfg));
        label(3, swift);
        await playThrough(ours, size.ours, swift, tok, cfg.sweep && (at => {
          if (at < cfg.sweep.at || stage.classList.contains("swept")) return;
          stage.classList.add("swept");
          label(3, swift);
        }));
        stage.classList.add("done");
        await spend(ms(PACE.end), tok);
        stage.style.setProperty("--stage", 0);
        await clock(tok, t => t > 360);
        index = after(index);
        load();
        settle(-1, false);
        await clock(tok, t => t > 120);
        run(0);
      } catch (err) {
        if (err !== STOP) throw err;
      }
    }

    function go(step) {
      grip.release();
      if (still || !visible) { token.live = false; settle(step); return; }
      run(step);
    }
    function choose(i) {
      if (i !== index) {
        index = i;
        load();
      }
      go(still ? 3 : 0);
      // The small videos sit below the stage. Bring the stage back into view.
      if (stage.getBoundingClientRect().top < 64) root.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    }

    // A teaser video carries the same short title as its case in the comparisons below, or a shorter one of its
    // own (`chip`) where that title would not fit on one line.
    const chips = new Map([...SITE.world, SITE.acts].flatMap(row => (row.groups ? row.groups.flatMap(group => group.clips) : row.clips).map(clip => [clip.id, clip.chip])));
    const loops = [];
    const cards = cases.map((cfg, i) => {
      const loop = el("video", { playsinline: "", loop: "", preload: "none", poster: cut(cfg.id, "loop.jpg"), "aria-hidden": "true", tabindex: "-1" });
      loop.muted = true;
      loops.push(loop);
      const card = el("button", { class: "case shot", type: "button", title: cfg.name, "aria-label": `${i + 1}. ${cfg.name}` },
        el("span", { class: "case-pic" }, loop, el("i", { class: "case-n", text: i + 1 }), el("i", { class: "case-bar" })),
        el("span", { class: "case-text" }, el("b", { text: cfg.chip || chips.get(cfg.id) || cfg.name })));
      card.addEventListener("click", () => choose(i));
      return card;
    });
    // The small videos are the only way to pick one. Each task heads its own set, and its name leads to
    // that task's part of the page.
    const reel = $("#hzReel");
    const sets = groups.map(group =>
      el("div", { class: "reel-set", role: "group", "aria-label": group.name },
        el("a", { class: "case-kind", href: `#${group.id}`, text: group.name }),
        el("div", { class: "reel-row" }, ...cards.filter((card, i) => group.cases.includes(cases[i])))));
    reel.append(...sets);
    stops.forEach((li, i) => $("button", li).addEventListener("click", () => go(i)));

    // The small videos play while they are on screen.
    let near = false;
    function roll() {
      loops.forEach((loop, i) => {
        if (!near || grip.paused) return loop.pause();
        if (!loop.src) loop.src = cut(cases[i].id, "loop.mp4");
        loop.play().catch(() => {});
      });
    }

    // Keep room for the longest prompt and program, so a new case never moves the page.
    function reserve() {
      const fill = [
        ["--ask", prompt, fillAsk],
        ["--code", code, (box, cfg) => {
          fillSig($(".hz-sig", box), cfg);
          $$("li", box).forEach((li, i) => {
            li.className = "on";
            $("b", li).textContent = cfg.steps[i][0];
            setCode($("code", li), cfg.steps[i][1]);
          });
        }]
      ];
      for (const [name, box, put] of fill) {
        const twin = box.cloneNode(true);
        [twin, ...$$("[id]", twin)].forEach(node => node.removeAttribute("id"));
        twin.style.cssText = `position:absolute;visibility:hidden;min-height:0;align-self:start;width:${box.offsetWidth}px`;
        root.append(twin);
        const tall = cases.map(cfg => { put(twin, cfg); return twin.offsetHeight; });
        twin.remove();
        root.style.setProperty(name, `${Math.max(...tall)}px`);
      }
    }

    // The stage always shows a pause button of its own, so the walk-through reads as something that can stop.
    // Reading the prompt or the program does not stop it.
    function controls() {
      const control = el("button", { class: "hz-ctl", type: "button" });
      control.innerHTML = GLYPH + "<span>Paused</span>";
      control.addEventListener("click", () => grip.toggle());
      // The stage has one button for the keyboard: this one.
      const middle = $(".pause", stage);
      middle.tabIndex = -1;
      middle.setAttribute("aria-hidden", "true");
      stage.append(control);
      const say = paused => {
        control.classList.toggle("on", paused);
        control.title = paused ? "Play" : "Pause";
        control.setAttribute("aria-label", paused ? "Play the walk-through" : "Pause the walk-through");
      };
      grip.watch(say);
      say(false);
    }

    load();
    settle(still ? 3 : -1);
    let width = 0;
    new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      reserve();
    }).observe(root);
    document.fonts?.ready.then(reserve);
    if (still) return;
    controls();
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === visible) return;
      visible = entry.isIntersecting;
      if (grip.paused) return;
      if (!visible) { token.live = false; [first, render, ours].forEach(v => v.pause()); }
      else if (!token.live) run(0);
    }, { threshold: 0.35 }).observe(stage);
    new IntersectionObserver(([entry]) => { near = entry.isIntersecting; roll(); }).observe(reel);
  }

  /* ---------- the two pipelines ---------- */
  // A pipeline as one figure: a round runs left to right along a rail, one step after another, each with a
  // picture of the same case. The method's round is the first pass, SAM 3's tracks, the program and its draft,
  // the repaint, and the agent's check, which may ask for one more round and no more. A world that takes keys
  // uses the same figure: its program is the world's rules, and its last steps are the painting, SAM 3's track of it
  // and a new prompt.
  // The same round as a diagram, for a page wide enough to hold one. It has two lanes, each a dashed line: latent
  // above and pixel below. A box is centred on the line of the space it lives in, so the line says where a step
  // happens. The frozen model works along the latent line: it starts from noise (all of it at first, later the
  // noise added to an encoded draft), denoises in steps, and ends in a latent with none left. Only two kinds of
  // arrow go from one line to the other: an encode, up, and a decode, down. What was asked for (a prompt, the keys) is in neither space and
  // stays above both. Grey is the frozen model's first pass, green what the code made, blue the frozen model
  // painting again. A step's marks are one group, shown when its turn comes.
  // `fits` sizes the boxes drawn around text, and `late` holds the pictures until the figure is near the screen.
  function diagram(M, size, shapes) {
    const W = 1200, ar = size.w / size.h, say = M.marks;
    // Where the two lines are. Each figure sets them from what it has to fit above and between them.
    let lat, pix;
    const S = (tag, attrs = {}, ...kids) => {
      const node = document.createElementNS(NS, tag);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
      node.append(...kids.flat(Infinity).filter(Boolean));
      return node;
    };
    const late = [], fits = [];
    let count = 0;
    // When a mark shows after its step begins: it fades in, or a line draws itself over `time` seconds.
    // The whole round is laid out faint from the start, and a step's marks come up to full strength in its turn.
    // A line that draws itself has a faint copy under it, so the way is in sight before anything moves along it.
    // PACE scales every delay and duration of the figure: under 1 is quicker.
    const PACE = .8, sec = t => `${+(t * PACE).toFixed(3)}s`;
    const fade = (node, delay = 0) => { node.classList.add("a"); node.style.setProperty("--d", sec(delay)); return node; };
    const draw = (node, delay = 0, time = .7) => {
      const ghost = node.cloneNode(true);
      ghost.classList.add("g");
      node.classList.add("w");
      node.style.setProperty("--d", sec(delay));
      node.style.setProperty("--t", sec(time));
      return [ghost, node];
    };
    const text = (x, y, words, cls = "", anchor) => S("text", { x, y, class: cls, ...(anchor ? { "text-anchor": anchor } : {}) }, words);
    const file = leaf => leaf.includes("/") ? MEDIA + leaf : cut(M.id, leaf);
    // A box of the case's shape, centred on a lane, and the middle of a box.
    const on = (x, lane, w) => { const h = Math.round(w / ar); return { x, y: Math.round(lane - h / 2), w, h }; };
    const cx = at => at.x + at.w / 2;
    // A picture in a rounded frame, edged with a hairline or with the colour of what made it. Each of `layers`
    // is a file and how solid it is; `over` is drawn on the picture.
    const tile = (at, layers, role = "", ...over) => {
      const id = `pf-${M.id}-${count++}`, frame = { x: at.x, y: at.y, width: at.w, height: at.h, rx: 8 };
      return S("g", { class: `pf-tile ${role}` }, S("clipPath", { id }, S("rect", frame)), S("rect", { ...frame, class: "pf-back" }),
        layers.map(([leaf, opacity = 1]) => {
          const image = S("image", { x: at.x, y: at.y, width: at.w, height: at.h, preserveAspectRatio: "xMidYMid slice", "clip-path": `url(#${id})`, opacity });
          late.push([image, file(leaf)]);
          return image;
        }), over, S("rect", { ...frame, class: "pf-edge" }));
    };
    const line = (d, role) => S("path", { d, class: `pf-line ${role}`, pathLength: 1 });
    // An arrowhead with its tip at a point.
    const head = (x, y, way, role) => S("path", { class: `pf-head ${role}`, d: {
      down: `M${x - 5} ${y - 8}h10L${x} ${y}Z`, up: `M${x - 5} ${y + 8}h10L${x} ${y}Z`, right: `M${x - 8} ${y - 5}v10L${x} ${y}Z` }[way] });
    // A step's number and name, with the name's baseline at y, and after it what does the step where that is worth a word.
    const name = (x, y, i, by) => S("g", {}, S("circle", { cx: x + 10, cy: y - 5, r: 10, class: "pf-dot" }),
      text(x + 10, y - .8, String(i + 1), "pf-n", "middle"),
      S("text", { x: x + 27, y, class: "pf-name" }, M.steps[i].name, by ? S("tspan", { dx: 7, class: "pf-sub" }, by) : null));
    // SAM 3's outlines of the objects, on a picture at `at`.
    const trace = at => shapes.filter(shape => shape.kind !== "prompts").flatMap(shape => [shape.points, ...(shape.parts || [])])
      .map(points => "M" + points.map(([x, y]) => `${(at.x + x * at.w).toFixed(1)} ${(at.y + y * at.h).toFixed(1)}`).join("L") + "Z").join("");
    // Words on a plate that takes their width once they are measured.
    const plate = (x, y, h, pad, cls, rows) => {
      const back = S("rect", { x, y, height: h, rx: Math.min(12, h / 2 - 2), width: 2 * pad + Math.max(...rows.map(([words]) => words.length)) * 7 });
      const marks = rows.map(([words, at, kind]) => text(x + pad, y + at, words, kind));
      fits.push(() => back.setAttribute("width", Math.ceil(Math.max(...marks.map(mark => mark.getComputedTextLength()))) + 2 * pad));
      return S("g", { class: cls }, back, marks);
    };
    const bubble = (x, y) => plate(x, y, 50, 15, "pf-ask", [[M.kind || "Prompt", 19, "kind"], [M.ask, 39, "ask"]]);
    const chip = (at, words, kind) => plate(at.x + 6, at.y + 6, 20, 6, "pf-chip", [[words, 14, kind]]);
    // The program: its signature, then the line that carries the rule, typed out. The agent's mark is on its corner.
    // `lead` is the argument a line of the diagram leads into, and the colour it is picked out in.
    const card = (at, rows, [lead, tint]) => S("g", { class: "pf-card" }, S("rect", { x: at.x, y: at.y, width: at.w, height: at.h, rx: 10 }),
      rows.map(([words, kind, indent], i) => {
        const x = at.x + 18 + indent * 7.8, y = at.y + at.h / 2 + 5 + (i - (rows.length - 1) / 2) * 22, cut = kind === "sig" ? words.lastIndexOf(lead) : -1;
        const cover = S("rect", { x: x - 2, y: y - 15, width: words.length * 7.9 + 6, height: 21, class: "pf-type" });
        cover.style.setProperty("--n", words.length);
        cover.style.setProperty("--d", sec(.3 + i * .7));
        return [S("text", { x, y, class: kind }, ...(cut < 0 ? [words] : [words.slice(0, cut), S("tspan", { class: tint }, lead), words.slice(cut + lead.length)])), cover];
      }),
      S("g", { transform: `translate(${at.x + at.w - 5} ${at.y + 5})`, class: "pf-agent" }, S("circle", { r: 13 }), S("path", { d: "M-3.4-3.6-7 0l3.6 3.6M3.4-3.6 7 0 3.4 3.6M1.3-5.2-1.3 5.2" })));
    // An arrow along a lane, from the edge of one box to the edge of the next.
    const along = (x0, x1, y, role, delay = 0) => [draw(line(`M${x0 + 4} ${y}H${x1 - 11}`, role), delay, .3), fade(head(x1 - 3, y, "right", role), delay + .25)];
    // An arrow from one lane to the other, and the word beside it: what going up or coming down is.
    const cross = (x, y0, y1, role, delay = 0) => [draw(line(`M${x} ${y0}V${y1 + (y1 < y0 ? 10 : -10)}`, role), delay, .4),
      fade(head(x, y1 + (y1 < y0 ? 2 : -2), y1 < y0 ? "up" : "down", role), delay + .35)];
    const word = (x, y, words, role, delay) => fade(text(x + 9, y, words, `pf-way ${role}`), delay);
    // The frozen model's way, in the order it happens. It starts from a latent with noise in it and denoises it
    // along the latent line, its steps on the way, until no noise is left: the dot. Only that latent is decoded,
    // by an arrow of its own, straight down to the pixel line. `dy` lifts a way off the line, so that two runs
    // from the same noised latent are two ways and the second does not pass through the result of the first.
    const paint = (x0, to, role, delay, dy = 0) => {
      const x1 = cx(to), y = lat + dy, end = x1 - 16;
      return [draw(line(`M${x0} ${y}H${end}`, role), delay, .7), fade(head(x1 - 8, y, "right", role), delay + .65),
        [.22, .55, .84].map((t, i) => fade(S("circle", { cx: x0 + (end - x0) * t, cy: y, r: 4, class: `pf-bead ${role}` }), delay + .15 + i * .15)),
        fade(text((x0 + end) / 2, y + (dy < 0 ? -11 : 21), say.denoise, `pf-way ${role}`, "middle"), delay + .4),
        fade(S("circle", { cx: x1, cy: y, r: 5, class: `pf-node ${role}` }), delay + .75),
        cross(x1, y + 5, to.y, role, delay + .8), word(x1, way, say.decode, role, delay + .95)];
    };
    // The prompt a denoising runs under goes into that run: a plate on the run's own side of the latent line,
    // and a short arrow from it into the line, ahead of the first step. `up` is the side: over the line or under it.
    const prompted = (x, y, up, [kind, words], delay = 0) => {
      const h = 38, top = up ? y - 30 - h : y + 30, stem = x + 22;
      return [fade(plate(x, top, h, 10, "pf-said", [[kind, 15, "kind"], [words, 30, "said"]]), delay),
        draw(line(`M${stem} ${up ? top + h : top}V${up ? y - 11 : y + 11}`, "keep"), delay + .2, .25),
        fade(head(stem, up ? y - 3 : y + 3, up ? "down" : "up", "keep"), delay + .4)];
    };
    const steps = M.steps.map(() => S("g", { class: "pf-s" }));
    const put = (i, ...marks) => steps[i].append(...marks.flat(Infinity).filter(Boolean));
    let H, way;

    if (M.loop) {
      // The pixel lane holds four pictures and the program, so its boxes are as wide as 1200 allows.
      const wide = 152, h = Math.round(wide / ar);
      const noise = { x: 56, y: 70, w: 92, h: 52 };
      lat = noise.y + noise.h / 2;
      const noised = on(0, lat, 124);
      pix = noised.y + noised.h + 62 + Math.round(h / 2);
      const first = on(170, pix, wide), mask = on(first.x + wide + 48, pix, wide), code = { x: mask.x + wide + 48, y: first.y, w: 258, h };
      const draft = on(code.x + code.w + 32, pix, wide), out = on(W - wide, pix, wide);
      const foot = first.y + h, under = foot + 22, turn = foot + 48, back = code.x + code.w - 34, round = out.x + wide - 32, gap = (back + round) / 2 - 125;
      noised.x = cx(draft) - noised.w / 2;
      way = Math.round((noised.y + noised.h + first.y) / 2) + 4;
      const contour = shapes.filter(shape => shape.kind !== "prompts").flatMap(shape => [shape.points, ...(shape.parts || [])])
        .map(points => "M" + points.map(([x, y]) => `${(mask.x + x * mask.w).toFixed(1)} ${(mask.y + y * mask.h).toFixed(1)}`).join("L") + "Z").join("");
      H = turn + 14;
      // 1. Latent: the round starts from noise and nothing else. The frozen model denoises it under the prompt,
      // and the latent it ends in is decoded into its first take. A video of your own is pixels already, and
      // comes in along the pixel lane, whose line shows before the arrow starts.
      // The prompt goes into that denoising, by a short arrow from its plate into the line ahead of the first step.
      const into = noise.x + noise.w + 10;
      put(0, fade(tile(noise, [["cut/noise.png"]])), fade(text(noise.x, noise.y + noise.h + 15, say.start, "pf-sub"), .1), fade(bubble(noise.x, 2), .1),
        draw(line(`M${into} 52V${lat - 11}`, "keep"), .3, .25), fade(head(into, lat - 3, "down", "keep"), .5),
        paint(noise.x + noise.w + 2, first, "keep", .5), fade(text(into + 10, lat - 13, say.model, "pf-role pf-sub"), .7),
        fade(tile(first, [["first.jpg"]]), 1.3), fade(name(first.x, under, 0), 1.4),
        fade(S("g", {}, line(`M104 ${pix}H${first.x - 11}`, "keep"), head(first.x - 3, pix, "right", "keep"), text(52, pix + 19, say.own, "pf-sub")), 1.5));
      // 2. Pixel: SAM 3's track of the object, as the mask the program will be handed.
      put(1, along(first.x + wide, mask.x, pix, "keep"), fade(text(mask.x - 24, pix - 9, say.tracker, "pf-sub", "middle"), .2),
        fade(tile(mask, [["first.jpg", .4]], "", S("path", { d: contour, class: "pf-mask" })), .45), fade(chip(mask, shapes[0].name, "mono"), .8),
        fade(name(mask.x, under, 1), .5));
      // 3. Pixel: the program takes the frames and the masks, and its draft comes out.
      put(2, along(mask.x + wide, code.x, pix, "code"), fade(text(code.x - 24, pix - 9, say.masks, "pf-mono code", "middle"), .2),
        fade(card(code, [[M.sig || SITE.hero.sig.join(""), "sig", 0], [M.code, "rule", 2]], [say.masks, "code"]), .2), fade(name(code.x, under, 2), .3),
        along(code.x + code.w, draft.x, pix, "code", 1.5),
        fade(tile(draft, [["draft.jpg"]], "code"), 1.7), fade(text(draft.x, under, say.draft, "pf-role code"), 1.8));
      // 4. Latent: the draft is encoded, noise is added where it changed, and the frozen model denoises from
      // there. The latent it ends in is decoded into the final video.
      put(3, cross(cx(draft), draft.y, noised.y + noised.h, "code"), word(cx(draft), way, say.encode, "code", .3),
        fade(tile(noised, [["noise.jpg"]]), .4), fade(name(noised.x, noised.y - 12, 3), .5),
        say.noise.map((words, i) => fade(text(noised.x - 12, lat - 4 + i * 17, words, "pf-role code halo", "end"), .6)),
        paint(noised.x + noised.w + 2, out, "flow", .8),
        fade(text(W, lat - 14, say.again, "pf-role flow", "end"), 1.1), fade(tile(out, [["final.jpg"]], "flow"), 1.9),
        fade(text(out.x, under, say.out, "pf-role flow"), 2));
      // 5. Pixel: the agent's check. It accepts, or sends the round back to the program once.
      put(4, fade(S("g", { transform: `translate(${out.x + out.w - 18} ${foot - 18})`, class: "pf-ok" }, S("circle", { r: 12 }), S("path", { d: "M-5 .4-1.5 3.9 5.2-3.4" })), .1),
        fade(S("path", { d: `M${round} ${foot + 4}V${turn - 12}Q${round} ${turn} ${round - 12} ${turn}H${back + 12}Q${back} ${turn} ${back} ${turn - 12}V${foot + 12}`, class: "pf-loop" }), .5),
        fade(head(back, foot + 3, "up", "flow"), .9),
        // The gap the label sits in stays solid while the label is faint, so the dashes do not run through it.
        S("rect", { x: gap, y: turn - 12, width: 250, height: 24, class: "pf-gap" }),
        fade(S("g", {}, S("circle", { cx: gap + 19, cy: turn, r: 10, class: "pf-dot" }),
          text(gap + 19, turn + 4.2, "5", "pf-n", "middle"),
          S("text", { x: gap + 36, y: turn + 5, class: "pf-name" }, M.steps[4].name, S("tspan", { dx: 8, class: "pf-sub" }, M.loop.toLowerCase()))), .6));
    } else {
      // What was asked for is above both lanes: the keys that were scripted, then the one held now.
      const keys = 60, h = Math.round(200 / ar);
      lat = keys + 60 + 24;
      const noised = on(0, lat, 124);
      pix = noised.y + noised.h + 58 + Math.round(h / 2);
      const draft = on(456, pix, 200), one = on(748, pix, 200), two = on(996, pix, 200), code = { x: 68, y: draft.y, w: 356, h };
      const foot = draft.y + h, under = foot + 26, lit = M.steps[1].chip[0];
      noised.x = cx(draft) - noised.w / 2;
      way = Math.round((noised.y + noised.h + draft.y) / 2) + 4;
      // Two prompts are two runs from the same noised draft, one a little under the latent line and one over it.
      const from = noised.x + noised.w + 2, apart = 8;
      const bytes = SITE.acts.clips.find(clip => clip.id === M.id).bytes;
      const key = (x, y, letter) => S("g", { class: letter === lit ? "pf-key lit" : "pf-key" }, S("rect", { x, y, width: 28, height: 28, rx: 6 }), text(x + 14, y + 18.4, letter, "", "middle"));
      const last = i => M.steps[i].shots.at(-1);
      H = under + 16;
      // 1. Pixel: the rules, written once, and how much code they are.
      put(0, fade(card(code, [[M.sig, "sig", 0], [M.code, "rule", 2], ["}", "sig", 0]], [say.act, "lead"])),
        fade(text(code.x + code.w - 14, foot - 12, `${(bytes / 1000).toFixed(1)} kB`, "pf-sub", "end"), 1.9), fade(name(code.x, under, 0), .2));
      // 2. The keys that were held, and the one that goes into the rules now. It goes straight down to them:
      // it passes the latent lane and stops at nothing on it.
      put(1, fade(bubble(68, 2)), fade(S("g", {}, key(134, keys, "W"), key(102, keys + 32, "A"), key(134, keys + 32, "S"), key(166, keys + 32, "D")), .3),
        fade(name(214, keys + 21, 1), .4), fade(text(238, keys + 40, M.steps[1].chip, "pf-sub"), .5),
        cross(148, keys + 66, code.y, "keep", .6), fade(text(158, way, say.act, "pf-mono halo"), .8));
      // 3. Pixel: the rules keep the state from one frame to the next, and draw each as a draft.
      put(2, draw(line(`M386 ${code.y}C386 ${code.y - 48} 322 ${code.y - 48} 322 ${code.y - 9}`, "keep"), 0, .6), fade(head(322, code.y - 1, "down", "keep"), .55),
        fade(text(354, code.y - 44, say.state, "pf-sub halo", "middle"), .3),
        along(code.x + code.w, draft.x, pix, "code", .5),
        fade(tile(draft, [[last(2)]], "code"), .7), fade(name(draft.x, under, 2), .8));
      // 4. Latent: the draft is encoded, noise is added all over it, and the frozen model denoises it under a prompt.
      // The prompt is where it acts: it goes into the denoising, and the picture that comes out carries no label.
      put(3, cross(cx(draft), draft.y, noised.y + noised.h, "code"), word(cx(draft), way, say.encode, "code", .3),
        fade(tile(noised, [[last(2)], ["cut/noise.png", .8]]), .5),
        say.noise.map((words, i) => fade(text(noised.x - 12, lat - 4 + i * 17, words, "pf-role code halo", "end"), .7)),
        prompted(from + 6, lat + apart, false, M.steps[3].say, .8),
        paint(from, one, "flow", 1.1, apart), fade(text(W, lat - apart - 14, say.again, "pf-role flow", "end"), 1.4),
        fade(tile(one, [[last(3)]], "flow"), 2.1), fade(name(one.x, under, 3), 2.1));
      // 5. Pixel: SAM 3's track of the object in the painting, which is held against the rules' state. Its name
      // goes to the right end of the picture it is drawn on, beside the name of the painting.
      const tracked = fade(S("g", { transform: `translate(${one.x + 92} 0)` }, name(0, under, 4, M.steps[4].by)), .2);
      fits.push(() => tracked.setAttribute("transform", `translate(${Math.round(one.x + one.w - tracked.getBBox().width)} 0)`));
      put(4, draw(S("path", { d: trace(one), class: "pf-seen", pathLength: 1 }), .1, .9), tracked);
      // 6. Another prompt: the same noised draft is denoised again, a run of its own, and decoded again. The new
      // prompt goes into that run from the other side of the line.
      put(5, prompted(from + 6, lat - apart, true, M.steps[5].say), paint(from, two, "flow", .3, -apart),
        fade(tile(two, [[last(5)]], "flow"), 1.4), fade(name(two.x, under, 5), 1.3));
    }
    // What a screen reader says for the picture: the figure's line where it has one, then its steps by name.
    const label = [M.lede, M.steps.map((step, i) => `${i + 1}. ${step.name}`).join(", ") + "."].filter(Boolean).join(" ");
    const svg = S("svg", { class: "pf", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": label },
      S("path", { d: `M52 ${lat}H${W}M52 ${pix}H${W}`, class: "pf-guide" }),
      text(44, lat + 6, say.axis[0], "pf-lane", "end"), text(44, pix + 6, say.axis[1], "pf-lane", "end"), steps);
    return { svg, steps, fits, late };
  }

  function pipeline(fig, M, outlines, cuts) {
    const size = cuts[M.id].stage;
    // A picture is a cut of the case, or a file of its own under media/.
    const shot = (leaf, cls) => el("img", { class: cls || "", src: leaf.includes("/") ? MEDIA + leaf : cut(M.id, leaf), alt: "", loading: "lazy", width: size.w, height: size.h });
    const line = (text, cls) => {
      const row = el("span", { class: `mf-ln ${cls}`, text });
      row.style.setProperty("--n", text.length);
      return row;
    };
    // What was asked for at a step, in the corner of its picture: a key, or a prompt after its kind.
    const said = step => step.say ? [el("i", { class: "mf-chip say" }, el("span", { text: step.say[0] }), " ", el("em", { text: step.say[1] }))]
      : step.chip ? [el("i", { class: "mf-chip say", text: step.chip })] : [];
    const views = {
      first: () => [shot("first.jpg")],
      track(step) {
        const svg = document.createElementNS(NS, "svg");
        svg.setAttribute("preserveAspectRatio", "none");
        svg.setAttribute("aria-hidden", "true");
        outline(svg, outlines[M.id], size);
        return [shot(step.shots ? step.shots[0] : "first.jpg"), svg, ...outlines[M.id].slice(0, 1).map(shape => el("i", { class: "mf-chip", text: shape.name }))];
      },
      // The program's signature, then the line of it that carries the rule.
      draft: () => [shot("draft.jpg"), el("code", { class: "mf-code" }, line(M.sig || SITE.hero.sig.join(""), "sig"), line(`  ${M.code}`, "rule"))],
      noise: () => [shot("noise.jpg"), shot("final.jpg", "mf-after"), shot("noise.jpg", "mf-inset")],
      check: () => [el("div", { class: "mf-trio", "aria-hidden": "true" },
        ...["first.jpg", "draft.jpg", "final.jpg"].map((leaf, i) => el("span", {}, shot(leaf), M.triplet[i]))),
        el("div", { class: "mf-verdict", "aria-hidden": "true" }, ...M.verdicts.map((text, i) => el("i", { class: i ? "more" : "ok", text })))],
      // One picture, or two with the second fading in over the first, and what was asked for in its corner.
      shot: step => [shot(step.shots[0]), ...step.shots.slice(1).map(leaf => shot(leaf, "mf-after")), ...said(step)],
      // The same picture, moving in on the keys drawn into its corner.
      keys: step => [shot(step.shots[0], "mf-zoom"), ...said(step)]
    };
    const steps = M.steps.map((step, i) => el("li", { class: `mf-step ${step.view}${i === M.steps.length - 1 ? " end" : ""}` },
      el("i", { class: "mf-node", "aria-hidden": "true", text: String(i + 1) }),
      el("div", { class: "mf-name" }, el("b", { text: step.name })),
      el("div", { class: "tile" }, ...views[step.view](step)),
      el("p", {}, units(step.text))));
    const ask = el("p", { class: "mf-ask ask bubble" }, el("span", { class: "ask-kind", text: M.kind || "Prompt" }), el("span", { class: "ask-text", text: M.ask }));
    const loop = M.loop ? [el("li", { class: "mf-loop", "aria-hidden": "true" }, el("span", { text: M.loop }), el("small", { text: M.back }))] : [];
    // The step with the code has the widest column: the third of the method, the first of the rules.
    const flow = el("ol", { class: M.steps[0].view === "draft" ? "mf-flow lead" : "mf-flow" }, ...steps, ...loop);
    const again = el("button", { class: "btn mf-again", type: "button", text: "Play again", hidden: "" });
    fig.style.setProperty("--ar", `${size.w}/${size.h}`);
    // Where the page is wide the round is a diagram, and the list above is put away.
    const art = diagram(M, size, outlines[M.id]);
    fig.append(...(M.lede ? [el("p", { class: "mf-lede", text: M.lede })] : []), el("div", { class: "mf-top" }, ask, again), flow, art.svg);
    // The diagram's pictures load when the figure is near the screen, and only if the diagram is what shows.
    let near = false;
    const wake = () => {
      if (!art.svg.getBoundingClientRect().width) return;
      art.fits.forEach(fit => fit());
      if (near) art.late.splice(0).forEach(([image, src]) => image.setAttribute("href", src));
    };
    new IntersectionObserver(([entry], watch) => { if (!entry.isIntersecting) return; watch.disconnect(); near = true; wake(); }, { rootMargin: "1000px 0px" }).observe(fig);
    new ResizeObserver(wake).observe(fig);
    document.fonts.ready.then(wake);

    // One step at a time. A step hands over a little after the last of its marks has begun to show, so a short
    // step is short and no step leaves the figure standing still. Before the first step the whole round is
    // there to be read, faint, for LEAD.
    const LEAD = 700, HOLD = 450;
    const WAIT = art.steps.map(group => Math.max(1100, HOLD + 1000 *
      Math.max(0, ...[...group.querySelectorAll(".a, .w")].map(node => parseFloat(node.style.getPropertyValue("--d")) || 0))));
    let timers = [];
    const parts = [...steps, ...loop, ...art.steps];
    const all = () => { parts.forEach(node => node.classList.add("on")); steps.forEach(node => node.classList.add("past")); };
    function play() {
      timers.forEach(clearTimeout);
      timers = [];
      parts.forEach(node => node.classList.remove("on", "past"));
      again.hidden = true;
      void fig.offsetWidth;
      let t = LEAD;
      steps.forEach((node, i) => {
        timers.push(setTimeout(() => { [node, art.steps[i]].forEach(part => part.classList.add("on")); if (i) steps[i - 1].classList.add("past"); }, t));
        t += WAIT[i];
      });
      loop.forEach(node => timers.push(setTimeout(() => node.classList.add("on"), t - 700)));
      timers.push(setTimeout(() => { steps.at(-1).classList.add("past"); }, t + 500));
      timers.push(setTimeout(() => { again.hidden = false; }, t + 1400));
    }
    again.addEventListener("click", play);
    if (still) return all();
    const seen = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      seen.disconnect();
      play();
    }, { rootMargin: "-30% 0px -30% 0px" });
    seen.observe(fig);
  }

  /* ---------- benchmarks ---------- */
  // Pairs of scores on a radar, one axis a benchmark. An axis runs from zero to the better of its two scores, so a shape
  // shows a share of the best.
  function bench() {
    const { title, rows } = SITE.bench, box = $("#benchPair");
    // The key names the two results as every comparison does: the name, then what the language model did for it.
    const sides = ["base", "ours"], credit = side => `(${NOTES[side]} ${AUTHOR})`;
    const keys = sides.map(side => `${NAMES[side]} ${credit(side)}`);
    $("#benchTitle").textContent = title;
    const show = (v, top, unit) => (unit ? `${v.toFixed(1)}${unit}` : top === 100 ? `${v.toFixed(1)}%` : v.toFixed(2)).replace("-", "−");
    const said = rows.map(([name, base, ours, top, unit]) => `${name}: ${show(base, top, unit)} to ${show(ours, top, unit)}`).join(", ");
    const key = el("p", { class: "bn-key" },
      ...sides.map(side => el("span", { class: side }, el("i", { "aria-hidden": "true" }), el("span", {}, el("b", { text: NAMES[side] }), ` ${credit(side)}`))));

    // Where the names do not fit around the radar, its axes are numbered and this list names them.
    const list = el("ol", { class: "bn-list" }, ...rows.map(([name, base, ours, top, unit], i) =>
      el("li", {}, el("span", { class: "bn-n", text: String(i + 1) }), el("span", { text: name }),
        el("span", { class: "bn-val" }, `${show(base, top, unit)} → `, el("b", { text: show(ours, top, unit) })))));
    const plot = el("div", { class: "bn-plot" }), card = el("div", { class: "bn-card" }, plot, key, list);
    box.append(card);

    const pen = document.createElement("canvas").getContext("2d");
    const family = getComputedStyle(plot).fontFamily;
    const wide = (text, weight, size) => { pen.font = `${weight} ${size}px ${family}`; return pen.measureText(text).width; };
    const n = rows.length, angle = i => -Math.PI / 2 + i * 2 * Math.PI / n;
    let drawn = 0;
    function draw() {
      const W = Math.floor(plot.clientWidth);
      if (!W || W === drawn) return;
      drawn = W;
      const tight = W < 600, size = 14, lh = size * 1.35, gap = 12;
      card.classList.toggle("tight", tight);
      const pairs = rows.map(([, base, ours, top, unit]) => [show(base, top, unit), show(ours, top, unit)]);
      // The radius is what the labels beside the chart leave of the width.
      let R = tight ? Math.min(140, W / 2 - 30) : 150;
      if (!tight) rows.forEach(([name], i) => {
        const c = Math.abs(Math.cos(angle(i)));
        const w = Math.max(wide(name, 600, size), wide(`${pairs[i][0]} → `, 400, size) + wide(pairs[i][1], 600, size));
        if (c > .25) R = Math.min(R, (W / 2 - w - 2) / c - gap);
      });
      R = Math.max(48, Math.floor(R));
      const pad = tight ? gap + size + 6 : gap + 2 * lh + 2, H = Math.ceil(2 * (R + pad)), cx = W / 2, cy = pad + R;
      const at = (i, f) => [cx + R * f * Math.cos(angle(i)), cy + R * f * Math.sin(angle(i))].map(v => v.toFixed(1));
      const share = (row, k) => Math.max(0.05, row[1 + k] / Math.max(row[1], row[2]));
      const rings = [1, 2, 3, 4].map(k => `<circle class="bn-ring${k === 4 ? " out" : ""}" cx="${cx}" cy="${cy}" r="${(R * k / 4).toFixed(1)}"/>`).join("");
      const spokes = rows.map((_, i) => `<path class="bn-spoke" d="M${cx} ${cy}L${at(i, 1).join(" ")}"/>`).join("");
      const shapes = [0, 1].map(k => {
        const points = rows.map((row, i) => at(i, share(row, k)));
        return `<g style="--c:var(--${k ? "ours" : "base"})"><path class="bn-s${k ? " ours" : ""}" d="M${points.map(p => p.join(" ")).join("L")}Z"/>` +
          points.map(([x, y]) => `<circle class="bn-dot" cx="${x}" cy="${y}" r="${k ? 4 : 3.5}"/>`).join("") + "</g>";
      }).join("");
      const labels = rows.map(([name], i) => {
        const c = Math.cos(angle(i)), s = Math.sin(angle(i));
        if (tight) return `<text class="bn-lab bn-n" text-anchor="middle" font-size="${size}" x="${(cx + (R + gap + 4) * c).toFixed(1)}" y="${(cy + (R + gap + 4) * s + size * .35).toFixed(1)}">${i + 1}</text>`;
        const x = (cx + (R + gap) * c).toFixed(1), y = cy + (R + gap) * s;
        const anchor = Math.abs(c) < .3 ? "middle" : c > 0 ? "start" : "end";
        const y0 = s > .3 ? y + size * .8 : s < -.3 ? y - 3 - lh : y + size * .35 - lh / 2;
        return `<text class="bn-lab" text-anchor="${anchor}" font-size="${size}" x="${x}" y="${y0.toFixed(1)}">${name.replace(/&/g, "&amp;").replace(/</g, "&lt;")}` +
          `<tspan class="bn-v" x="${x}" dy="${lh.toFixed(1)}">${pairs[i][0]} → <tspan class="bn-o">${pairs[i][1]}</tspan></tspan></text>`;
      }).join("");
      plot.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${keys[0]}, then ${keys[1]}. ${said}">` +
        `${rings}${spokes}<g class="bn-shapes" style="transform-origin:${cx}px ${cy}px">${shapes}</g>${labels}</svg>`;
    }
    new ResizeObserver(draw).observe(plot);
    draw();

    // The shapes grow when the chart comes into view.
    if (still) return box.classList.add("on");
    const seen = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      box.classList.add("on");
      seen.disconnect();
    }, { threshold: .25 });
    seen.observe(box);
  }

  /* ---------- world model ---------- */
  const pairs = new Map();
  // A comparison that has played through is not simply played again: its row decides what comes next.
  const start = pair => {
    if (pair.grip.paused || dialog.open) return;
    if (pair.play) return pair.play();
    if (still) return;
    if (pair.over) pair.next();
    else pair.videos.forEach(v => v.play().catch(() => {}));
  };
  const watcher = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const pair = pairs.get(entry.target);
      pair.seen = entry.isIntersecting;
      if (pair.seen) { start(pair); pair.enter(); }
      else pair.videos.forEach(v => v.pause());
    }
  }, { threshold: 0.25 });

  // A tapered arrow along a curve: thin where the code ends, thick where the video begins.
  let arrows = 0;
  function arrow() {
    const id = `arrow${arrows++}`, svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "arrow");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = `<defs><linearGradient id="${id}g" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="var(--blue)" stop-opacity=".28"/><stop offset=".6" stop-color="var(--blue)"/></linearGradient>
      <mask id="${id}m" maskUnits="userSpaceOnUse" x="-40" y="-40" width="900" height="900"><path class="arrow-line" pathLength="1"/></mask></defs>
      <path class="arrow-shaft" mask="url(#${id}m)" fill="url(#${id}g)"/><path class="arrow-head"/>`;
    return svg;
  }
  function bend(svg, a, b, c, d, k = 1) {
    const at = t => {
      const u = 1 - t, k = [0, 1].map(i => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]);
      const v = [0, 1].map(i => u * u * (b[i] - a[i]) + 2 * u * t * (c[i] - b[i]) + t * t * (d[i] - c[i])), n = Math.hypot(...v);
      return [...k, v[0] / n, v[1] / n];
    };
    const put = pts => "M" + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L") + "Z";
    const left = [], right = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, [x, y, dx, dy] = at(t), w = (.8 + 1.9 * t) * k;
      left.push([x - dy * w, y + dx * w]);
      right.unshift([x + dy * w, y - dx * w]);
    }
    const [x, y, dx, dy] = at(1), wing = side => [x - (dx * 6.5 + dy * side) * k, y - (dy * 6.5 - dx * side) * k];
    $(".arrow-shaft", svg).setAttribute("d", put([...left, ...right]));
    $(".arrow-head", svg).setAttribute("d", put([[x + dx * 19 * k, y + dy * 19 * k], wing(11.5), [x - dx, y - dy], wing(-11.5)]));
    $(".arrow-line", svg).setAttribute("d", `M${a}C${b} ${c} ${d}`);
    const fade = $("linearGradient", svg);
    [["x1", a[0]], ["y1", a[1]], ["x2", d[0]], ["y2", d[1]]].forEach(([k, v]) => fade.setAttribute(k, v));
  }
  // Beside the code it sweeps right and lands on the result's edge. From above, it drops between
  // the two results and hooks into the right one. In one column it leads down to it.
  function aim(svg, flow, law, tile, rival, label) {
    const box = flow.getBoundingClientRect(), card = law.getBoundingClientRect(), goal = tile.getBoundingClientRect();
    if (!box.width || !goal.width) return;
    const top = card.bottom - box.top + 9, left = rival.getBoundingClientRect().right;
    if (left < goal.left && goal.top > card.bottom) {
      const gap = goal.left - left, x = left - box.left, y = goal.top - box.top;
      if (gap > 60) {
        const from = x + gap / 2 - 9, end = x + gap - 23, low = y + 44;
        bend(svg, [from, top], [from, top + (low - top) * .62], [from + (end - from) * .12, low - 6], [end, low]);
      } else {
        // Start as far left as the label leaves room, then round the corner of the left video.
        const text = document.createRange();
        text.selectNodeContents(label);
        const from = x - Math.max(0, Math.min(30, left - text.getBoundingClientRect().right - 10)), low = y + 18;
        bend(svg, [from, top], [from, top + (low - top) * .4], [x - 4 + Math.max(0, from - x + 11) * .35, low - 11], [x + gap - 14, low], .8);
      }
    } else if (goal.left > card.right) {
      const from = card.width * .4, reach = goal.left - box.left - 25 - from;
      const drop = Math.min(goal.height - 26, Math.max(goal.height * .76, top + 58)) - top;
      bend(svg, [from, top], [from - 2, top + drop * .85], [from + reach * .34, top + drop * 1.22], [from + reach, top + drop + 2]);
    } else {
      const mid = box.width / 2;
      bend(svg, [mid - 30, top], [mid - 30, top + 44], [mid + 22, top + 18], [mid + 22, top + 64]);
    }
  }

  // Code may wrap after an operator. The unwritten part keeps its space, so nothing moves while it types.
  function codeText(text, from, to) {
    const out = document.createDocumentFragment();
    let run = "";
    for (let i = from; i < to; i++) {
      run += text[i];
      if ("*,=+".includes(text[i]) && text[i + 1] !== "=") { out.append(run, document.createElement("wbr")); run = ""; }
    }
    out.append(run);
    return out;
  }

  // A case button is a picture with one title under it. Pointing at it (or focusing it) enlarges the picture
  // and plays the result. The prompt is on the stage once the case is chosen, and in the button's label.
  // `own` gives a case that is not a comparison its own picture, film and label.
  function caseButton(clip, cuts, pick, own) {
    const { h } = own || cuts[clip.id].cmp;
    const pic = el("span", { class: h > 420 ? "case-pic tall" : "case-pic" },
      el("img", { src: own ? own.still : cut(clip.id, "mini.jpg"), alt: "", loading: "lazy", width: 480, height: 263 }));
    pic.style.setProperty("--ar", `584/${h}`);
    const glyph = el("i", { class: "case-play" });
    glyph.innerHTML = '<svg viewBox="0 0 12 12"><path d="M3.4 1.9v8.2L10 6z" fill="currentColor"/></svg>';
    pic.append(glyph, el("i", { class: "case-bar" }));
    const button = el("button", { class: "case", type: "button", "data-id": clip.id, "aria-label": own ? own.label : `${clip.chip}. ${kindOf(clip)}: ${clip.ask}` }, pic,
      el("span", { class: "case-text" }, el("b", { text: clip.chip })));
    let timer = 0, video = null;

    function preview() {
      if (still || video || button.getAttribute("aria-pressed") === "true") return;
      clearTimeout(timer);
      button.classList.add("peek");
      timer = setTimeout(() => {
        const mine = video = el("video", { playsinline: "", loop: "", "aria-hidden": "true", tabindex: "-1" });
        mine.muted = true;
        mine.src = own ? own.video : cut(clip.id, "cmp.mp4");
        mine.addEventListener("loadedmetadata", () => { mine.playbackRate = Math.min(2, Math.max(1, mine.duration / 6)); });
        mine.addEventListener("playing", () => { if (video === mine) pic.classList.add("live"); });
        $("img", pic).after(mine);
        mine.play().catch(() => {});
      }, 90);
    }
    function rest() {
      clearTimeout(timer);
      button.classList.remove("peek");
      pic.classList.remove("live");
      const old = video;
      video = null;
      if (old) setTimeout(() => { old.pause(); old.removeAttribute("src"); old.load(); old.remove(); }, 260);
    }
    button.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") preview(); });
    button.addEventListener("pointerleave", rest);
    button.addEventListener("focus", () => { if (button.matches(":focus-visible")) preview(); });
    button.addEventListener("blur", rest);
    button.addEventListener("click", () => pick(clip));
    // `rest` ends the preview. The row calls it when this case goes on the stage, by a click or in its turn.
    return [button, rest];
  }

  // A row is a line and a stage. The line has the row's name and a button for every case, and is always in
  // sight. The stage, under it, plays the case in view, and only one row of a part has its stage open: `host`
  // is what the part gives a row to open itself with (see part()). `marks` presses the button of the case on
  // an open stage, and of none while the stage is shut.
  const caseLinks = new Map(), marks = new WeakMap();
  function shell(row, host, cases, stage, mark, cls = "wm") {
    const line = el("div", { class: "wm-line" }, ...(host.named ? [el(host.level, { class: "wm-name", text: row.title })] : []), cases);
    const article = el("article", { class: cls, id: `world-${row.id}` }, line, stage);
    marks.set(article, mark);
    return article;
  }
  function caseLink() {
    const link = el("a", { class: "case-link", title: "Link to this example" });
    link.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>';
    return link;
  }
  function comparison(cuts, row, host) {
    const groups = row.groups || [{ name: "", clips: row.clips }];
    const clips = groups.flatMap(group => group.clips);
    const lawTitle = el("b"), lawCode = el("code");
    const kind = el("span", { class: "ask-kind" }), ask = el("p", { class: "ask-text" });
    // The two results read the same file: one shows its left half, the other its right half.
    // An editing case also shows the video it starts from.
    const [source, base, ours] = [
      ["source", "Original video", "Input to both results"],
      ["base", NAMES.base, NOTES.base, AUTHOR],
      ["ours", NAMES.ours, NOTES.ours, AUTHOR]
    ].map(([side, name, text, author]) => {
      const video = el("video", { playsinline: "", preload: "none" });
      video.muted = true;
      video.controls = still;
      const cap = el("p");
      const note = el("span", {}, text, ...(author ? [" ", el("i", { text: author })] : []));
      return { video, cap, note, node: el("figure", { class: `duo-side ${side}` },
        el("div", { class: "duo-name" }, el("b", { text: name }), note), el("div", { class: "tile" }, video), cap) };
    });
    const defaultBaselineNote = [...base.note.childNodes];
    const defaultGuidedNote = [...ours.note.childNodes];
    const link = caseLink();
    const law = el("div", { class: "law" }, lawTitle, lawCode), pointer = arrow();
    const flow = el("div", { class: "agent-flow" }, law, pointer);
    const agent = el("div", { class: "agent" },
      el("div", { class: "duo-name" }, el("b", { text: "Coding agent" }), el("span", { text: "wrote this line of Python" })),
      flow);
    const full = el("button", { class: "btn", type: "button" });
    full.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.6v8.8L10.4 6z" fill="currentColor"/></svg>Watch the walkthrough';
    const duo = el("div", { class: "duo" }, el("div", { class: "duo-trio" },
      el("div", { class: "duo-top" }, el("div", { class: "duo-prompt ask bubble" }, kind, ask), el("div", { class: "duo-tools" }, full, link)),
      source.node, base.node, agent, ours.node));
    const tile = $(".tile", ours.node), rival = $(".tile", base.node);
    const point = () => aim(pointer, flow, law, tile, rival, base.note);

    const waiting = new Set();
    // Pausing one video stops every video of this comparison, all on the same frame.
    const grip = pausable([source, base, ours].map(side => $(".tile", side.node)), () => {
      pair.videos.forEach(video => video.pause());
      const { currentTime } = base.video;
      pair.videos.forEach(video => { if (video.readyState && video.currentTime !== currentTime) video.currentTime = currentTime; });
    }, () => start(pair));

    let current = null, writing = 0, turn = 0, fixed = false;
    // A row plays its cases one after another, as the teaser does. A case that has played through holds its
    // last frame for END, fades for FADE, and the next case takes the stage. After the last comes the first.
    const END = 1100, FADE = 360;
    const after = () => clips[(clips.indexOf(current) + 1) % clips.length];
    const pair = { videos: [base.video, ours.video], grip, seen: false, over: false,
      enter() { if (!still && !agent.dataset.wrote) write(); },
      next() {
        clearTimeout(turn);
        // Where cases differ in height, the next one moves everything below the stage. A reader who is already
        // past the stage, with only its end left in the upper half of the window, sees this case again instead.
        // A direct link keeps its comparison in view for another look.
        if (location.hash === link.hash || (!fixed && duo.getBoundingClientRect().bottom < innerHeight / 2)) {
          pair.over = false;
          pair.videos.forEach(v => { v.currentTime = 0; });
          return start(pair);
        }
        duo.classList.add("turn");
        turn = setTimeout(() => {
          duo.classList.remove("turn");
          // Paused or scrolled away during the fade: the case stays, and goes on when it plays again.
          if (!pair.seen || grip.paused || dialog.open) return;
          // After its last case the row hands over to the next row of its part, and waits there at its first case.
          if (current === clips.at(-1) && host.onward()) { pair.seen = false; show(clips[0]); }
          else show(after());
        }, FADE);
      } };

    // Everything about a case except its videos and the typing.
    const LIMIT = 350;
    function lay(clip) {
      const { h } = cuts[clip.id].cmp;
      duo.classList.toggle("edit", Boolean(clip.edit));
      // Keep one keyboard pause control in the first visible panel.
      if (!still) $(".pause", base.node).tabIndex = clip.edit ? -1 : 0;
      duo.style.setProperty("--ar", `584/${h}`);
      duo.style.setProperty("--fit", Math.min(1, LIMIT / h).toFixed(4));
      kind.textContent = kindOf(clip);
      ask.replaceChildren(...joined(clip.ask));
      lawTitle.textContent = clip.law[0];
      lawCode.replaceChildren(codeText(clip.law[1], 0, clip.law[1].length));
      base.note.replaceChildren(...(clip.baselineNote ? [clip.baselineNote] : defaultBaselineNote));
      ours.note.replaceChildren(...(clip.guidedNote ? [clip.guidedNote] : defaultGuidedNote));
      base.cap.replaceChildren(units(clip.base));
      ours.cap.replaceChildren(units(clip.ours));
    }

    // On wide screens the stage keeps the height of its tallest case, so the page below stays put when the
    // row goes on to the next case. On narrow ones each case has its own height: see next().
    function reserve() {
      duo.style.removeProperty("--tall");
      fixed = matchMedia("(min-width:1000px)").matches;
      if (!fixed) return;
      let tall = 0;
      for (const clip of clips) {
        lay(clip);
        tall = Math.max(tall, duo.offsetHeight);
      }
      duo.style.setProperty("--tall", `${tall}px`);
      lay(current);
      point();
    }

    function write() {
      const text = current.law[1];
      clearTimeout(writing);
      agent.dataset.wrote = "1";
      agent.classList.remove("sent");
      ours.node.classList.remove("lit");
      lawCode.classList.add("typing");
      const step = Math.max(16, Math.min(34, 1100 / text.length));
      (function next(n) {
        lawCode.replaceChildren(
          el("span", { class: "w" }), el("span", { class: "g" }));
        lawCode.firstChild.append(codeText(text, 0, n));
        lawCode.lastChild.append(codeText(text, n, text.length));
        if (n < text.length) { writing = setTimeout(next, step, n + 1); return; }
        writing = setTimeout(() => {
          lawCode.classList.remove("typing");
          agent.classList.add("sent");
          ours.node.classList.add("lit");
        }, 180);
      })(0);
    }

    const buttons = new Map(), rests = new Map();
    const mark = () => buttons.forEach((button, id) => button.setAttribute("aria-pressed", String(host.shown && id === current.id)));
    function show(clip) {
      current = clip;
      link.href = `#case-${clip.id}`;
      link.setAttribute("aria-label", `Link to this example. ${clip.ask}`);
      clearTimeout(turn);
      pair.over = false;
      duo.classList.remove("turn");
      buttons.forEach(button => button.style.removeProperty("--p"));
      mark();
      rests.get(clip.id)();
      lay(clip);
      point();
      grip.release();
      pair.videos.forEach(video => video.pause());
      pair.videos = clip.edit ? [base.video, ours.video, source.video] : [base.video, ours.video];
      waiting.clear();
      pair.videos.forEach(video => {
        if (!still) waiting.add(video);
        const leaf = video === source.video ? "src" : "cmp";
        video.poster = cut(clip.id, `${leaf}.jpg`);
        video.src = cut(clip.id, `${leaf}.mp4`);
      });
      // The first frame of the case that follows is ready before its turn.
      if (!still) new Image().src = cut(after().id, "cmp.jpg");
      if (still || !pair.seen) {
        // A phone can scroll the stage offscreen while the previous line is still typing.
        clearTimeout(writing);
        delete agent.dataset.wrote;
        lawCode.classList.remove("typing");
        ours.node.classList.remove("lit");
        agent.classList.toggle("sent", still);
      } else write();
      if (pair.seen) start(pair);
    }

    function pick(clip) {
      host.open();
      show(clip);
      host.settle();
    }

    // Hold the first frame of each panel until the others are ready. Even the two
    // crops of the same file can start at different times on a cold load.
    function ready({ currentTarget: video }) {
      if (!waiting.delete(video)) return;
      if (waiting.size) video.pause();
      else if (pair.seen && !pair.over) start(pair);
    }
    for (const { video } of [base, ours, source]) {
      video.addEventListener("playing", ready);
      video.addEventListener("error", ready);
      // If a panel buffers mid-clip, let it refill before the others advance.
      video.addEventListener("waiting", () => {
        if (still || video.paused || video.seeking || !pair.videos.includes(video)) return;
        waiting.add(video);
        for (const other of pair.videos) if (!waiting.has(other)) other.pause();
      });
    }
    base.video.addEventListener("timeupdate", () => {
      const { currentTime, duration } = base.video;
      if (duration) buttons.get(current.id).style.setProperty("--p", (currentTime / duration).toFixed(3));
    });
    base.video.addEventListener("ended", () => {
      // Without motion the reader plays each case by hand, so it goes back to its start.
      if (still) return pair.videos.forEach(v => { v.currentTime = 0; });
      pair.over = true;
      clearTimeout(turn);
      turn = setTimeout(() => { if (pair.seen) start(pair); }, END);
    });

    const cases = el("div", { class: groups.length > 1 ? "cases grouped" : "cases", role: "group", "aria-label": `${row.title} examples` },
      ...groups.map(group => {
        const list = el("div", { class: "case-list" }, ...group.clips.map(clip => {
          const [button, rest] = caseButton(clip, cuts, pick);
          caseLinks.set(`case-${clip.id}`, () => {
            show(clip);
            return duo.closest(".wm");
          });
          buttons.set(clip.id, button);
          rests.set(clip.id, rest);
          return button;
        }));
        // A row with fewer cases keeps its buttons the same size, and in the middle.
        list.style.setProperty("--n", group.clips.length);
        if (!group.name) return list;
        return el("div", { class: "case-group", role: "group", "aria-label": group.name }, el("p", { class: "case-kind", text: group.name }), list);
      }));

    full.addEventListener("click", () => film(current.id));
    show(clips[0]);
    pairs.set(duo, pair);
    watcher.observe(duo);
    const sized = new ResizeObserver(point);
    [flow, law, tile].forEach(node => sized.observe(node));
    let width = 0;
    new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      reserve();
    }).observe(duo);
    document.fonts?.ready.then(reserve);
    return shell(row, host, cases, el("div", { class: "wm-stage" }, duo), mark);
  }

  /* ---------- simulation ---------- */
  // Each film contains both physical setups. The three films are the reference
  // and the two generations, all sampled at the same 124 instants.
  function simulation(row, records, host) {
    const link = caseLink();
    if (!records) return el("article", { class: "wm sim", id: `world-${row.id}` },
      el("p", { text: "The simulation data could not load. Reload the page to try again." }));
    const stage = el("div", { class: "wm-stage" });

    const kind = el("span", { class: "ask-kind" }), task = el("h4", { class: "ask-text" });
    const params = el("dl", { class: "sim-params" });
    const prompt = el("p"), solver = el("p", { class: "sim-solver" });
    const details = el("div", { class: "sim-details", id: `prompt-${row.id}`, hidden: "" }, prompt, solver);
    const label = el("span", { text: "Full prompt" });
    const toggle = el("button", { class: "btn sim-toggle", type: "button", "aria-controls": details.id, "aria-expanded": "false" }, label);
    toggle.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 4 6 8.5 10.5 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    function expand(open) {
      details.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
      label.textContent = open ? "Hide prompt" : "Full prompt";
    }
    toggle.addEventListener("click", () => expand(details.hidden));
    stage.addEventListener("keydown", event => {
      if (event.key === "Escape" && !details.hidden) { expand(false); toggle.focus(); }
    });
    stage.append(el("div", { class: "sim-task ask bubble" },
      el("div", { class: "sim-heading" }, el("div", {}, kind, task), el("div", { class: "sim-tools" }, toggle, link)), params, details));

    // The reference, then the two results under the names they have in every other row.
    const arms = [
      ["simulation", "Simulation", ""],
      ["enhanced", NAMES.base, "base"],
      ["ours", NAMES.ours, "ours"]
    ];
    const grid = el("div", { class: "sim-grid" });
    const method = el("span");
    const videos = arms.map(([file, name, side]) => {
      const id = `${row.id}-${file}`;
      const caption = el("figcaption", { id, class: "duo-name" },
        el("b", { text: name }), side ? el("span", {}, NOTES[side], " ", el("i", { text: AUTHOR })) : method);
      const video = el("video", { playsinline: "", preload: "none", "aria-labelledby": id });
      video.muted = true;
      grid.append(el("figure", { class: `duo-side ${side}` }, caption, el("div", { class: "tile" }, video)));
      return video;
    });
    const lead = videos[0], play = el("button", { class: "sim-play", type: "button" });
    play.innerHTML = GLYPH;
    const range = el("input", { type: "range", min: 0, step: 1, value: 0, "aria-label": "Simulation time" });
    const clock = el("span", { class: "sim-time", "aria-hidden": "true" });
    const error = el("span", { class: "sim-error", role: "status", hidden: "", text: "Video unavailable. Press play to retry." });
    stage.append(grid, el("div", { class: "sim-controls" }, play, range, clock, error));

    const buttons = new Map(), waiting = new Set();
    let current, record, frame = 0, replay;
    const mark = () => buttons.forEach(({ button }, id) => button.setAttribute("aria-pressed", String(host.shown && id === current.id)));
    // The last frame represents the end of the physical interval, not the
    // video duration. Seeking inside a frame avoids landing on its boundary.
    function display(index) {
      frame = Math.min(index, record.frames - 1);
      const fraction = frame / (record.frames - 1);
      const time = +(fraction * record.duration).toFixed(record.duration < 2 ? 3 : 1);
      range.value = frame;
      clock.textContent = `${time} / ${record.duration} ${record.unit}`;
      range.setAttribute("aria-valuetext", `${time} ${record.unit} of ${record.duration} ${record.unit}`);
      buttons.get(current.id).button.style.setProperty("--p", fraction);
    }
    function seek(video) {
      video.playbackRate = 1;
      if (video.readyState) video.currentTime = (frame + 0.1) / record.fps;
      else video.preload = "auto";
    }
    function stop() {
      clearTimeout(replay);
      videos.forEach(video => video.pause());
      display(Math.floor(lead.currentTime * record.fps));
      videos.forEach(video => { if (video.readyState) seek(video); });
    }
    const grip = pausable($$(".tile", grid), stop, () => start(pair), true);
    const pair = { videos, grip, seen: false, enter() {}, play() {
      if (!pair.seen) return;
      clearTimeout(replay);
      if (!error.hidden) { show(current); return; }
      if (frame === record.frames - 1) { display(0); videos.forEach(seek); }
      // Load only visible sets. A fast connection to one of the three files
      // must not let that player run ahead while the others decode frame one.
      if (waiting.size) {
        for (const video of waiting) video.preload = "auto";
        return;
      }
      for (const video of videos) {
        video.play().catch(err => {
          if (err.name === "NotAllowedError" && !grip.paused) grip.toggle();
        });
      }
    } };
    function status() {
      play.classList.toggle("on", grip.paused);
      play.setAttribute("aria-label", grip.paused ? "Play comparison" : "Pause comparison");
    }
    grip.watch(status);
    play.addEventListener("click", grip.toggle);
    range.addEventListener("input", () => {
      const next = +range.value;
      if (!grip.paused) grip.toggle();
      display(next);
      videos.forEach(seek);
    });
    for (const video of videos) {
      video.addEventListener("loadedmetadata", () => { if (frame) seek(video); });
      video.addEventListener("canplay", () => {
        if (waiting.delete(video) && !waiting.size) start(pair);
      });
      video.addEventListener("waiting", () => {
        if (video.paused || video.seeking || video.readyState >= 3) return;
        waiting.add(video);
        videos.forEach(other => other.pause());
      });
      video.addEventListener("error", () => {
        error.hidden = false;
        if (!grip.paused) grip.toggle();
      });
    }
    const followers = videos.slice(1);
    let ticking;
    function tick() {
      if (lead.paused) return;
      const index = Math.floor(lead.currentTime * record.fps);
      if (frame !== index) {
        display(index);
        // Correct clock drift gradually. Repeated hard seeks make the slower
        // decoders fall further behind, especially when all three start at once.
        for (const video of followers) {
          if (video.paused || video.seeking) continue;
          const drift = lead.currentTime - video.currentTime;
          if (Math.abs(drift) > 0.25) seek(video);
          else {
            const rate = Math.abs(drift) < 0.008 ? 1 : 1 + Math.max(-0.3, Math.min(0.3, 6 * drift));
            if (Math.abs(rate - video.playbackRate) > 0.01) video.playbackRate = rate;
          }
        }
      }
      ticking = requestAnimationFrame(tick);
    }
    lead.addEventListener("playing", () => {
      cancelAnimationFrame(ticking);
      tick();
    });
    // Keep the selected task and its parameters in view while the films loop.
    lead.addEventListener("ended", () => {
      stop();
      replay = setTimeout(() => start(pair), 850);
    });

    function show(clip) {
      clearTimeout(replay);
      current = clip;
      record = records[clip.id];
      link.href = `#case-sim-${clip.id}`;
      link.setAttribute("aria-label", `Link to ${clip.chip}`);
      kind.textContent = clip.chip;
      task.textContent = clip.ask;
      method.textContent = clip.method;
      const fields = record.panels.map((panel, i) => [panel, clip.views[i]]);
      params.replaceChildren(...[...fields, ...clip.parameters].map(([name, value]) =>
        el("div", {}, el("dt", { text: name }), el("dd", { text: value }))));
      // Break before the rendering instructions without changing the prompt.
      const split = record.prompt.indexOf("Render 124 ");
      if (split > 0) prompt.replaceChildren(record.prompt.slice(0, split), el("span", { text: record.prompt.slice(split) }));
      else prompt.textContent = record.prompt;
      solver.textContent = `Reference simulation · ${record.solver}`;
      expand(false);
      mark();
      buttons.get(clip.id).rest();
      grid.style.setProperty("--ar", `${record.width}/${record.height}`);
      range.max = record.frames - 1;
      display(0);
      error.hidden = true;
      videos.forEach((video, i) => {
        video.pause();
        waiting.add(video);
        video.playbackRate = 1;
        video.preload = "none";
        video.poster = simulationFile(clip.id, record, "initial.png");
        video.src = simulationFile(clip.id, record, arms[i][0] + ".mp4");
      });
      if (pair.seen) start(pair);
    }
    function pick(clip) {
      host.open();
      show(clip);
      history.replaceState(history.state, "", link.hash);
      host.settle();
    }
    const list = el("div", { class: "case-list" }, ...row.clips.map(clip => {
      const file = leaf => simulationFile(clip.id, records[clip.id], leaf);
      const [button, rest] = caseButton(clip, null, pick, {
        h: 320, still: file("mini.jpg"), video: file("ours.mp4"), label: `${clip.chip}. ${clip.ask}`
      });
      button.dataset.id = `sim-${clip.id}`;
      buttons.set(clip.id, { button, rest });
      caseLinks.set(`case-sim-${clip.id}`, () => {
        if (current !== clip) show(clip);
        return article;
      });
      return button;
    }));
    const article = shell(row, host, el("div", { class: "cases", role: "group", "aria-label": `${row.title} examples` }, list), stage, mark, "wm sim");
    show(row.clips.find(clip => location.hash === `#case-sim-${clip.id}`) || row.clips[0]);
    if (still) grip.toggle();
    status();
    pairs.set(grid, pair);
    watcher.observe(grid);
    return article;
  }

  /* ---------- worlds that take keys ---------- */
  // The row of worlds that take keys. On the left, a few rules take the keys and keep the state (with the size of
  // the file they are in), over the frames those rules drew. On the right, and larger, the video model's painting
  // of those frames. The two films are the same play, with the held keys drawn into both.
  function acts(row, host) {
    const file = (clip, leaf) => `${MEDIA}world/${clip.id}-${clip.style}/${leaf}`;
    const lawTitle = el("b"), lawCode = el("code"), ask = el("p", { class: "ask-text" }), size = el("span");
    const [draft, ours] = [
      ["base draft", "Rules’ draft", "What the rules drew", "draft"],
      ["ours", NAMES.ours, `${NAMES.base} paints the same frames`, "film"]
    ].map(([side, name, text, leaf]) => {
      const video = el("video", { playsinline: "", preload: "none" });
      video.muted = true;
      video.controls = still;
      const cap = el("p"), note = el("span", { text });
      return { video, cap, note, leaf, node: el("figure", { class: `duo-side ${side}` },
        el("div", { class: "duo-name" }, el("b", { text: name }), note), el("div", { class: "tile" }, video), cap) };
    });
    const law = el("div", { class: "law" }, lawTitle, lawCode);
    const flow = el("div", { class: "agent-flow" }, law);
    const agent = el("div", { class: "agent" },
      el("div", { class: "duo-name sized" }, el("b", { text: "Heuristic rules" }), size),
      flow);
    const duo = el("div", { class: "duo acts" }, el("div", { class: "duo-trio" },
      el("div", { class: "duo-top" },
        el("div", { class: "duo-prompt ask bubble" }, el("span", { class: "ask-kind", text: "Scripted keys" }), ask)),
      agent, draft.node, ours.node));
    duo.style.setProperty("--ar", "1280/768");
    const tile = $(".tile", draft.node), painted = $(".tile", ours.node), label = $(".duo-name", draft.node);
    const videos = [ours.video, draft.video], sides = [draft, ours];

    const grip = pausable([tile, painted], () => {
      videos.forEach(video => video.pause());
      if (draft.video.readyState) draft.video.currentTime = ours.video.currentTime;
    }, () => start(pair));

    let current = null, writing = 0, turn = 0, fixed = false;
    // Like the rows above, this one plays its cases one after another: a film that has played through holds
    // its last frame for END, fades for FADE, and the next world takes the stage.
    const END = 1100, FADE = 360;
    const after = () => row.clips[(row.clips.indexOf(current) + 1) % row.clips.length];
    const pair = { videos, grip, seen: false, over: false,
      enter() { if (!still && !agent.dataset.wrote) write(); },
      next() {
        clearTimeout(turn);
        // On a narrow screen the next case can move what is below the stage. A reader already past it sees this one again.
        if (!fixed && duo.getBoundingClientRect().bottom < innerHeight / 2) {
          pair.over = false;
          videos.forEach(v => { v.currentTime = 0; });
          return start(pair);
        }
        duo.classList.add("turn");
        turn = setTimeout(() => {
          duo.classList.remove("turn");
          if (!pair.seen || grip.paused || dialog.open) return;
          if (current === row.clips.at(-1) && host.onward()) { pair.seen = false; show(row.clips[0]); }
          else show(after());
        }, FADE);
      } };

    function lay(clip) {
      ask.replaceChildren(...joined(clip.ask));
      size.textContent = `${(clip.bytes / 1000).toFixed(1)} kB`;
      lawTitle.textContent = clip.law[0];
      lawCode.replaceChildren(codeText(clip.law[1], 0, clip.law[1].length));
      draft.cap.replaceChildren(units(clip.draft));
      ours.cap.replaceChildren(units(clip.ours));
    }

    // On wide screens the stage keeps the height of its tallest case, so changing case does not move the page under it.
    // There the rules and the draft share the film's height: the draft is as wide as their column, or as wide as
    // the longest rule above it leaves room for, so that it ends where the film ends.
    function reserve() {
      duo.style.removeProperty("--tall");
      duo.style.removeProperty("--draft");
      fixed = matchMedia("(min-width:1000px)").matches;
      if (!fixed) return;
      const px = (node, side) => parseFloat(getComputedStyle(node)[side]);
      let card = 0, tall = 0;
      for (const clip of row.clips) {
        lay(clip);
        card = Math.max(card, px(law, "paddingTop") + lawTitle.offsetHeight + px(lawCode, "marginTop") + lawCode.offsetHeight + px(law, "paddingBottom"));
      }
      const room = painted.offsetHeight - card - px(label, "marginTop") - label.offsetHeight - px(tile, "marginTop");
      duo.style.setProperty("--draft", `${Math.floor(Math.max(160, Math.min(draft.node.clientWidth, room * 1280 / 768)))}px`);
      for (const clip of row.clips) {
        lay(clip);
        tall = Math.max(tall, duo.offsetHeight);
      }
      duo.style.setProperty("--tall", `${tall}px`);
      lay(current);
    }

    function write() {
      const text = current.law[1];
      clearTimeout(writing);
      agent.dataset.wrote = "1";
      sides.forEach(side => side.node.classList.remove("lit"));
      lawCode.classList.add("typing");
      const step = Math.max(16, Math.min(34, 1100 / text.length));
      (function next(n) {
        lawCode.replaceChildren(el("span", { class: "w" }), el("span", { class: "g" }));
        lawCode.firstChild.append(codeText(text, 0, n));
        lawCode.lastChild.append(codeText(text, n, text.length));
        if (n < text.length) { writing = setTimeout(next, step, n + 1); return; }
        writing = setTimeout(() => {
          lawCode.classList.remove("typing");
          sides.forEach(side => side.node.classList.add("lit"));
        }, 180);
      })(0);
    }

    const buttons = new Map(), rests = new Map();
    const mark = () => buttons.forEach((button, id) => button.setAttribute("aria-pressed", String(host.shown && id === current.id)));
    function show(clip) {
      current = clip;
      clearTimeout(turn);
      pair.over = false;
      duo.classList.remove("turn");
      buttons.forEach(button => button.style.removeProperty("--p"));
      mark();
      rests.get(clip.id)();
      lay(clip);
      grip.release();
      [draft, ours].forEach(side => {
        side.video.pause();
        side.video.poster = file(clip, side === ours ? "poster.jpg" : "draft.jpg");
        side.video.src = file(clip, `${side.leaf}.mp4`);
      });
      // The first frames of the world that follows are ready before its turn.
      if (!still) ["poster.jpg", "draft.jpg"].forEach(leaf => { new Image().src = file(after(), leaf); });
      if (still || !pair.seen) {
        clearTimeout(writing);
        delete agent.dataset.wrote;
        lawCode.classList.remove("typing");
        sides.forEach(side => side.node.classList.remove("lit"));
      } else write();
      if (pair.seen) start(pair);
    }

    function pick(clip) {
      host.open();
      show(clip);
      host.settle();
    }

    // The draft is a file of its own. Keep it on the same frame as the painted film.
    const sync = () => {
      const lead = ours.video, video = draft.video;
      if (!lead.paused && !video.seeking && Math.abs(video.currentTime - lead.currentTime) > .08) video.currentTime = lead.currentTime;
    };
    draft.video.addEventListener("playing", sync);
    ours.video.addEventListener("timeupdate", () => {
      const { currentTime, duration } = ours.video;
      if (duration) buttons.get(current.id).style.setProperty("--p", (currentTime / duration).toFixed(3));
      if (!still) sync();
    });
    ours.video.addEventListener("ended", () => {
      if (still) return videos.forEach(v => { v.currentTime = 0; });
      pair.over = true;
      clearTimeout(turn);
      turn = setTimeout(() => { if (pair.seen) start(pair); }, END);
    });

    const cases = el("div", { class: "cases acts-cases", role: "group", "aria-label": `${row.title} examples` },
      el("div", { class: "case-list" }, ...row.clips.map(clip => {
        const [button, rest] = caseButton(clip, null, pick,
          { h: 584 * 768 / 1280, still: file(clip, "mini.jpg"), video: file(clip, "film.mp4"), label: `${clip.chip}. Scripted keys: ${clip.ask}` });
        buttons.set(clip.id, button);
        rests.set(clip.id, rest);
        caseLinks.set(`case-${clip.id}`, () => {
          show(clip);
          return duo.closest(".wm");
        });
        return button;
      })));

    show(row.clips[0]);
    pairs.set(duo, pair);
    watcher.observe(duo);
    let width = 0;
    new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      reserve();
    }).observe(duo);
    document.fonts?.ready.then(reserve);
    return shell(row, host, cases, el("div", { class: "wm-stage" }, duo), mark);
  }

  /* ---------- sections below the method ---------- */
  const clipsOf = row => row.groups ? row.groups.flatMap(group => group.clips) : row.clips;
  const rowOf = new Map([...SITE.world, ...SITE.simulations, SITE.acts].map(row => [row.id, row]));
  // The applications come in groups, and a group has one or more parts. A part lists its rows as lines, one
  // under another, so every case of the part is in sight while scrolling. One row of the part has its stage
  // open, under its line: the first, then whichever row a case is picked from. A row that has played its last
  // case hands over to the row under it.
  // `reveals` opens a row for a link to it.
  const reveals = new WeakMap();
  const groupName = group => group.short || group.title.join(" ");
  const lines = texts => texts.flatMap((line, i) => [...(i ? [" "] : []), el("span", { class: "ln", text: line })]);
  function apps(cuts, records, outlines) {
    const A = SITE.apps;
    const isSim = row => SITE.simulations.includes(row);
    function build(row, host) {
      if (row === SITE.acts) return acts(row, host);
      if (isSim(row)) return simulation(row, records, host);
      return comparison(cuts, row, host);
    }
    function part({ id, title, lede, rows }, name) {
      const many = rows.length > 1, panels = [];
      const stageOf = panel => $(".wm-stage", panel);
      let at = -1;
      // `from` and `to` are one place before and after the change, and it stays where it is in the window:
      // a stage that shuts above the reader would otherwise move everything under it.
      function open(i, from, to) {
        if (i === at) return;
        const y = from?.getBoundingClientRect().top;
        at = i;
        panels.forEach((panel, j) => {
          panel.classList.toggle("open", j === i);
          const stage = stageOf(panel);
          if (stage) stage.hidden = j !== i;
          marks.get(panel)?.();
        });
        if (from) scrollBy({ top: to.getBoundingClientRect().top - y, behavior: "instant" });
      }
      rows.forEach((rowId, i) => {
        const row = rowOf.get(rowId);
        const panel = build(row, {
          named: many, level: title ? "h4" : "h3",
          get shown() { return at === i; },
          // A case of this row was picked: its line stays under the pointer.
          open() { open(i, panel.firstElementChild, panel.firstElementChild); },
          // The stage that was asked for has to be in sight, and the page moves no further than that takes. A row
          // that fits in the window stays where it is. Otherwise the page moves until the end of the stage is
          // in the window, but never so far that the line that was just pressed leaves by the top; a line that
          // is under the top bar comes down from under it.
          settle() {
            const stage = stageOf(panel), box = stage.getBoundingClientRect();
            const head = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
            const room = panel.getBoundingClientRect().top - head;
            const past = box.bottom - parseFloat(getComputedStyle(stage).paddingBottom) + 16 - innerHeight;
            const by = room < 0 ? room : Math.min(Math.max(0, past), room);
            if (Math.abs(by) > 8) scrollBy({ top: by, behavior: still ? "auto" : "smooth" });
          },
          // The row under this one takes the stage, in the same place in the window. The last row of a part
          // starts again instead, and so does a row whose reader is already past it.
          onward() {
            const stage = stageOf(panel), next = panels[i + 1] && stageOf(panels[i + 1]);
            if (!next || stage.getBoundingClientRect().bottom < innerHeight / 2) return false;
            open(i + 1, stage, next);
            return true;
          }
        });
        panels.push(panel);
        if (many) reveals.set(panel, () => open(i));
        else panel.setAttribute("aria-label", name);
      });
      open(0);
      const list = el("div", { class: "rows" }, ...panels);
      // The lines of a part share their columns, as many as its longest row has cases.
      list.style.setProperty("--cols", Math.max(...rows.map(rowId => clipsOf(rowOf.get(rowId)).length)));
      return el("div", { class: many ? "part lines" : "part", id },
        ...(title ? [el("h3", { class: "part-head", text: title })] : []),
        ...(lede ? [el("p", { class: "lede", text: lede })] : []),
        list);
    }
    // A group that names a pipeline has that figure between its lede and its examples.
    const figures = [];
    const sections = A.groups.map(group => {
      const fig = group.pipeline && el("div", { class: "mf-fig", id: group.pipeline });
      if (fig) figures.push([fig, SITE[group.pipeline]]);
      return el("section", { class: "world wrap", id: group.id },
        el("h2", { class: "group-head" }, ...lines(group.title)),
        ...(group.lede ? [el("p", { class: "lede" }, ...lines([group.lede].flat()))] : []),
        ...(fig ? [fig] : []),
        ...group.parts.map(item => part(item, item.title || groupName(group))));
    });

    // The overview: the three groups side by side, so the whole range is in sight before the examples begin.
    // A part with several rows has a tile for each row, which goes through the cases of that row. A part with
    // one row has a tile for each of its cases. A tile leads to what it shows.
    const still1 = (row, clip) => row === SITE.acts ? `${MEDIA}world/${clip.id}-${clip.style}/mini.jpg`
      : isSim(row) ? simulationFile(clip.id, records[clip.id], "mini.jpg") : cut(clip.id, "mini.jpg");
    const clip1 = (row, clip) => row === SITE.acts ? { src: `${MEDIA}world/${clip.id}-${clip.style}/film.mp4` }
      : isSim(row) ? { src: simulationFile(clip.id, records[clip.id], "ours.mp4") }
        : { src: cut(clip.id, "cmp.mp4"), panel: 584 / cuts[clip.id].cmp.h };
    const tiles = [];
    const count = entries => entries.reduce((sum, entry) => sum + entry.clips.length, 0);
    const lanes = group => group.parts.flatMap(item => {
      const rows = item.rows.map(id => rowOf.get(id)).filter(row => records || !isSim(row));
      if (!rows.length) return [];
      const entries = rows.length > 1
        ? rows.map(row => ({ row, clips: clipsOf(row), name: row.title, href: `#world-${row.id}` }))
        : clipsOf(rows[0]).map(clip => ({ row: rows[0], clips: [clip], name: clip.chip, href: `#case-${isSim(rows[0]) ? "sim-" : ""}${clip.id}` }));
      // Over its tiles a lane has its name, or where it has none, how many examples it leads to.
      const lane = el("div", { class: "map-lane" },
        item.title ? el("a", { class: "map-part", href: `#${item.id}`, text: item.title }) : el("span", { class: "map-part", text: `${count(entries)} examples` }),
        el("div", { class: "map-tiles" }, ...entries.map(entry => {
          entry.pic = el("span", { class: "map-pic" },
            el("img", { src: still1(entry.row, entry.clips[0]), alt: "", loading: "lazy", width: 480, height: 263 }));
          entry.tile = el("a", { class: "map-tile", href: entry.href }, entry.pic, el("b", { text: entry.name }));
          entry.at = 0;
          tiles.push(entry);
          return entry.tile;
        })));
      // Three tiles make a column, and more of them make more columns. Two tiles are large ones, as wide as two columns.
      const n = entries.length, cols = Math.ceil(n / 3), wide = n < 3 ? 2 : cols;
      if (n < 3) lane.classList.add("big");
      lane.style.setProperty("--cols", cols);
      lane.style.setProperty("--w", wide);
      lane.dataset.w = wide;
      lane.dataset.n = count(entries);
      return [lane];
    });
    const map = el("div", { class: "map" }, ...A.groups.map(group => {
      // A group whose lanes all have names says how many examples it has after its own name.
      const all = lanes(group), n = all.reduce((sum, lane) => sum + +lane.dataset.n, 0);
      const box = el("div", { class: "map-group" },
        el("a", { class: "map-head", href: `#${group.id}` }, el("b", { text: groupName(group) }),
          ...(group.parts.every(item => item.title) ? [el("span", { text: `${n} examples` })] : [])),
        el("div", { class: "map-lanes" }, ...all));
      box.style.setProperty("--w", all.reduce((sum, lane) => sum + +lane.dataset.w, 0));
      return box;
    }));
    const lede = A.lede.replace("{cases}", count(tiles));
    $("#parts").append(el("section", { class: "apps wrap", id: "apps" },
      el("h2", { class: "hl-head", text: A.title }), el("p", { class: "lede", text: lede }), map), ...sections);
    // A figure is drawn once it is on the page.
    figures.forEach(([fig, M]) => pipeline(fig, M, outlines, cuts));

    // One tile at a time plays the result of its case, and the light moves on to another tile. The tile under
    // the pointer keeps it. Where motion is not wanted, the tiles stay as they are.
    let live = null, timer = 0, seen = false, held = null, turn = 0;
    function rest() {
      if (!live) return;
      const { entry, video } = live;
      live = null;
      entry.tile.classList.remove("live");
      setTimeout(() => { video.pause(); video.removeAttribute("src"); video.load(); video.remove(); }, 400);
    }
    function light(entry) {
      if (live?.entry === entry) return;
      rest();
      const clip = entry.clips[entry.at], { src, panel } = clip1(entry.row, clip);
      $("img", entry.pic).src = still1(entry.row, clip);
      const video = el("video", { playsinline: "", loop: "", "aria-hidden": "true", tabindex: "-1" });
      video.muted = true;
      if (panel) {
        // A comparison is two panels in one file. Show the right one, as large as it takes to cover the tile.
        const box = entry.pic.getBoundingClientRect(), k = Math.max(1, box.width / box.height / panel);
        video.className = "half";
        video.style.width = `${(k * 1204 / 584 * 100).toFixed(2)}%`;
        video.style.right = `${(-(k - 1) / 2 * 100).toFixed(2)}%`;
      }
      video.src = src;
      const mine = live = { entry, video };
      video.addEventListener("playing", () => { if (live === mine) entry.tile.classList.add("live"); });
      entry.pic.append(video);
      video.play().catch(() => {});
      entry.at = (entry.at + 1) % entry.clips.length;
    }
    const STAY = 3200;
    function step() {
      clearTimeout(timer);
      if (!seen || document.hidden || dialog.open) return rest();
      if (!held) {
        // Neighbours on the map are far apart in time.
        turn = (turn + 7) % tiles.length;
        light(tiles[turn]);
      }
      timer = setTimeout(step, STAY);
    }
    if (still) return;
    new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; step(); }, { threshold: .2 }).observe(map);
    document.addEventListener("visibilitychange", step);
    for (const entry of tiles) {
      entry.tile.addEventListener("pointerenter", event => {
        if (event.pointerType !== "mouse") return;
        held = entry;
        light(entry);
      });
      entry.tile.addEventListener("pointerleave", () => { if (held === entry) held = null; });
    }
  }

  /* ---------- walkthroughs ---------- */
  const titles = new Map(SITE.films);
  const dialog = $("#film"), filmVideo = $("#filmVideo");

  // What the dialog plays. `from` is the tile it was opened from: the film grows out of it.
  function openFilm(src, poster, label, from) {
    filmVideo.poster = poster;
    filmVideo.src = src;
    dialog.setAttribute("aria-label", label);
    pairs.forEach(pair => pair.videos.forEach(v => v.pause()));
    dialog.showModal();
    filmVideo.play().catch(() => {});
    const start = from && !still && from.getBoundingClientRect(), end = start && filmVideo.getBoundingClientRect();
    if (!start || !start.width || !end.width) return;
    const ease = "cubic-bezier(.22,.7,.19,1)";
    filmVideo.animate([
      { transform: `translate(${start.left + start.width / 2 - end.left - end.width / 2}px,${start.top + start.height / 2 - end.top - end.height / 2}px) scale(${start.width / end.width})`, opacity: .5 },
      { transform: "none", opacity: 1 }], { duration: 480, easing: ease });
    dialog.animate([{ backgroundColor: "rgba(0,0,0,0)" }, {}], { duration: 320, easing: "ease-out" });
  }
  function film(id, from) {
    openFilm(filmFile(id, `${navigator.connection?.saveData ? "-fast" : ""}.mp4`) + version(id), filmFile(id, ".jpg"), titles.get(id) || "Walkthrough", from);
  }
  dialog.addEventListener("close", () => {
    filmVideo.pause();
    filmVideo.removeAttribute("src");
    filmVideo.load();
    pairs.forEach(pair => { if (pair.seen) start(pair); });
  });
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  $("#filmClose").addEventListener("click", () => dialog.close());

  /* ---------- the wall ---------- */
  // Every case as a tile on a wall that drifts to the left and comes round again. Pointing at a tile plays
  // its result, a click opens its walkthrough or simulation, and the wall can be dragged.
  // SIZES is how large the five tiles of a column are, column after column.
  const SIZES = [[.47, .52, 1.14, .47, .42], [1.05, .64, .47, .52, .57], [.44, .41, .56, 1.02, .83],
    [.4, .72, .5, .45, .44], [.4, .9, .5, .68, 1.1], [.8, .89, .7, .41, .45]];
  const STEP = 18;   // seconds the wall takes to drift one column
  function wall(cuts, records) {
    const field = $("#wall"), deep = SIZES[0].length;
    // A case shows the right panel of its comparison clip, which is the result with the method. A wide
    // panel fills the tile. A tall one is shown whole, as it is in the still.
    const cases = SITE.films.filter(([id]) => cuts[id]?.cmp).map(([id, title]) => {
      const { h } = cuts[id].cmp, panel = 584 / h / (16 / 9);
      return { title, still: cut(id, "mini.jpg"), clip: cut(id, "cmp.mp4"), open: tile => film(id, tile),
        frame: `width:${((h > 420 ? Math.min(1, panel) : Math.max(1, panel)) * 100).toFixed(1)}%;aspect-ratio:${(584 / h).toFixed(4)}`,
        shape: `aspect-ratio:${(1204 / h).toFixed(4)}` };
    });
    const worlds = SITE.acts.clips.map(clip => {
      const dir = `${MEDIA}world/${clip.id}-${clip.style}/`, title = `${clip.chip}: ${clip.ask}`;
      return { title, still: `${dir}mini.jpg`, clip: `${dir}film.mp4`, open: tile => openFilm(`${dir}film.mp4`, `${dir}poster.jpg`, title, tile) };
    });
    const simulations = records ? SITE.simulations.flatMap(row => row.clips).map(({ id, ask }) => {
      const file = leaf => simulationFile(id, records[id], leaf);
      const hash = `#case-sim-${id}`;
      return { title: ask, still: file("mini.jpg"), clip: file("ours.mp4"),
        shape: "width:100%;object-fit:contain;background:#080e18",
        open() { if (location.hash === hash) follow(); else location.hash = hash; } };
    }) : [];
    // Neighbours on the page are far apart on the wall.
    const all = [...cases, ...worlds, ...simulations], stride = [7, 5, 3, 1].find(k => all.length % k) || 1;
    const items = all.map((_, i) => all[i * stride % all.length]);
    const count = SIZES.length * Math.max(2, Math.ceil(items.length / (deep * SIZES.length)));

    const tiles = [];
    const cols = Array.from({ length: count }, (_, c) => el("div", { class: "wl-col" }, ...SIZES[c % SIZES.length].map((size, r) => {
      const item = items[(c * deep + r) % items.length];
      const tile = el("button", { class: "wl-tile", type: "button", tabindex: tiles.length ? "-1" : "0", "aria-label": `Play: ${item.title}`, style: `--scale:${size}` },
        el("img", { src: item.still, alt: "", loading: "lazy", draggable: "false" }));
      tiles.push({ tile, item, x: 0, y: 0, vx: 0, vy: 0,
        rate: 19 - 9 * (.7 * ((.618 * tiles.length + .37) % 1) + .25 * size), pull: .012 + .12 * size * size });
      return tile;
    })));
    field.append(...cols);
    const byTile = new Map(tiles.map(entry => [entry.tile, entry]));

    // Where the wall is, in columns. A column that leaves on the left comes back on the right.
    let at = 0, wide = 0, row = 0;
    function place() {
      cols.forEach((col, c) => { col.style.transform = `translate3d(${((((c - at) % count) + count) % count - 1.5) * wide}px,0,0)`; });
    }
    function shift(px) {
      if (!wide) return;
      at += px / wide;
      place();
    }
    new ResizeObserver(() => {
      wide = cols[0].offsetWidth;
      row = cols[0].offsetHeight / (cols[0].childElementCount || 1);
      place();
    }).observe(field);

    // The tiles sit on springs. The pointer's movement pushes the ones near it, and a drag pulls the large ones further.
    let frame = 0, then = 0, push = null, seen = false, grab = null, dragged = false, glide = 0;
    const soft = (v, most) => Math.round(10 * most * Math.tanh(v / most)) / 10;
    const drifting = () => seen && !still && !document.hidden && !grab?.pan && !glide && !dialog.open && !field.matches(":focus-within:has(:focus-visible)");
    function run() { if (!frame) { then = performance.now(); frame = requestAnimationFrame(step); } }
    function step(now) {
      const dt = Math.min(.05, (now - then) / 1000);
      then = now;
      frame = 0;
      let busy = drifting();
      if (busy) shift(dt / STEP * wide);
      if (push) {
        const reach = Math.max(140, 1.75 * row), gain = 1.8 * Math.min(1, .36 * row / Math.hypot(push.dx, push.dy));
        for (const entry of tiles) {
          const box = entry.tile.getBoundingClientRect();
          const dx = (box.left + box.width / 2 - push.x) / reach, dy = (box.top + box.height / 2 - push.y) / reach, near = Math.max(0, 1 - dx * dx - dy * dy) ** 2;
          entry.vx += push.dx * gain * near;
          entry.vy += push.dy * gain * near;
        }
        push = null;
      }
      for (const entry of tiles) {
        if (!entry.x && !entry.y && !entry.vx && !entry.vy) continue;
        // A critically damped spring, stepped exactly.
        const fade = Math.exp(-entry.rate * dt), mx = (entry.vx + entry.rate * entry.x) * dt, my = (entry.vy + entry.rate * entry.y) * dt;
        entry.x = (entry.x + mx) * fade;
        entry.y = (entry.y + my) * fade;
        entry.vx = (entry.vx - entry.rate * mx) * fade;
        entry.vy = (entry.vy - entry.rate * my) * fade;
        if (Math.abs(entry.x) + Math.abs(entry.y) + (Math.abs(entry.vx) + Math.abs(entry.vy)) / entry.rate < .08) {
          entry.x = entry.y = entry.vx = entry.vy = 0;
          entry.tile.style.removeProperty("translate");
          continue;
        }
        busy = true;
        entry.tile.style.translate = `${soft(entry.x, .08 * row)}px ${soft(entry.y, .022 * row)}px`;
      }
      if (busy) run();
    }
    new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; run(); }).observe(field);
    document.addEventListener("visibilitychange", run);
    dialog.addEventListener("close", () => { tiles.forEach(entry => entry.tile.classList.remove("held")); run(); });

    // Dragging moves the wall, and it keeps going for a moment after the pointer lets go.
    function pan(px) {
      shift(px);
      for (const entry of tiles) entry.x -= entry.pull * px;
      run();
    }
    function drop() {
      cancelAnimationFrame(glide);
      glide = 0;
      grab = null;
      field.classList.remove("dragging");
      run();
    }
    field.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button) return;
      drop();
      dragged = false;
      grab = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, speed: 0, pan: false };
    });
    field.addEventListener("pointermove", event => {
      if (!event.isPrimary) return;
      if (!grab || !event.buttons) {
        if (event.pointerType === "touch" || event.buttons || still) return;
        push = { x: event.clientX, y: event.clientY, dx: (push?.dx || 0) + event.movementX, dy: (push?.dy || 0) + event.movementY };
        return run();
      }
      if (grab.id !== event.pointerId) return;
      const px = grab.x - event.clientX;
      if (!grab.pan) {
        if (Math.abs(px) < 6) return;
        if (Math.abs(event.clientY - grab.y) > Math.abs(px)) { grab = null; return; }
        field.setPointerCapture(event.pointerId);
        grab.pan = dragged = true;
        field.classList.add("dragging");
        hush();
      }
      pan(px);
      const dt = Math.max(1, event.timeStamp - grab.time);
      grab.speed += (px / dt - grab.speed) * (1 - Math.exp(-dt / 38));
      grab.time = event.timeStamp;
      grab.x = event.clientX;
    });
    field.addEventListener("pointerup", event => {
      if (grab?.id !== event.pointerId) return;
      if (!grab.pan) { grab = null; return; }
      const most = Math.min(2.6, field.clientWidth / 210);
      const speed = Math.min(most, Math.max(-most, grab.speed)) * Math.exp(-(event.timeStamp - grab.time) / 50);
      if (still || Math.abs(speed) < .06) return drop();
      const from = performance.now();
      let gone = 0;
      grab = null;
      glide = requestAnimationFrame(function slide(now) {
        const fade = Math.exp(-Math.max(0, now - from) / 240), to = 240 * speed * (1 - fade);
        pan(to - gone);
        gone = to;
        if (Math.abs(speed * fade) < .022) drop(); else glide = requestAnimationFrame(slide);
      });
    });
    field.addEventListener("pointercancel", drop);
    field.addEventListener("pointerleave", () => { if (grab && !grab.pan) grab = null; });
    // A drag is not a click.
    field.addEventListener("click", event => { if (dragged && event.detail) { event.stopPropagation(); event.preventDefault(); } }, true);

    // Pointing at a tile plays its result over the still.
    let live = null;
    function hush() {
      if (!live) return;
      const { tile, video, timer } = live;
      live = null;
      clearTimeout(timer);
      tile.classList.remove("live");
      if (video) setTimeout(() => video.remove(), 220);
    }
    function preview(entry) {
      if (still || grab?.pan || live?.tile === entry.tile) return;
      hush();
      const mine = live = { tile: entry.tile, video: null, timer: setTimeout(() => {
        const video = el("video", { playsinline: "", loop: "", "aria-hidden": "true", tabindex: "-1", ...(entry.item.shape ? { style: entry.item.shape } : { class: "whole" }) });
        mine.video = el("span", { class: "wl-clip", style: entry.item.frame || "width:100%;aspect-ratio:16/9" }, video);
        video.muted = true;
        video.src = entry.item.clip;
        video.addEventListener("playing", () => { if (live === mine) entry.tile.classList.add("live"); });
        entry.tile.append(mine.video);
        video.play().catch(() => {});
      }, 90) };
    }
    field.addEventListener("pointerover", event => {
      const entry = event.pointerType !== "touch" && !event.buttons && byTile.get(event.target.closest(".wl-tile"));
      if (entry) preview(entry);
    });
    field.addEventListener("pointerout", event => {
      if (live && event.target.closest(".wl-tile") === live.tile && !live.tile.contains(event.relatedTarget)) hush();
    });

    field.addEventListener("click", event => {
      const entry = byTile.get(event.target.closest(".wl-tile"));
      if (!entry) return;
      hush();
      entry.item.open(entry.tile);
      if (dialog.open) entry.tile.classList.add("held");
    });

    // The arrow keys go from tile to tile, and the wall turns to show the one that has the focus.
    function reveal(tile) {
      const box = tile.getBoundingClientRect(), frameBox = field.getBoundingClientRect(), room = Math.min(40, frameBox.width * .05);
      if (box.left < frameBox.left + room) shift(box.left - frameBox.left - room);
      else if (box.right > frameBox.right - room) shift(box.right - frameBox.right + room);
    }
    field.addEventListener("keydown", event => {
      const index = tiles.findIndex(entry => entry.tile === document.activeElement);
      if (index < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
      const r = index % deep, shown = [...cols[0].children].filter(tile => tile.offsetParent).length || deep;
      const move = { ArrowLeft: -deep, ArrowRight: deep, ArrowUp: r === 0 ? shown - 1 : -1, ArrowDown: r === shown - 1 ? 1 - shown : 1 }[event.key];
      if (move === undefined) return;
      event.preventDefault();
      const next = tiles[(index + move + tiles.length) % tiles.length].tile;
      tiles[index].tile.tabIndex = -1;
      next.tabIndex = 0;
      next.focus({ preventScroll: true });
    });
    field.addEventListener("focusin", event => {
      const tile = event.target.closest(".wl-tile");
      if (tile && tile.matches(":focus-visible")) reveal(tile);
    });
    field.addEventListener("focusout", run);
  }

  /* ---------- sidebar ---------- */
  // A slim rail in the page margin that opens to the section names. Without a margin or a mouse it is a
  // floating button that names the section in view and opens the same list.
  function sidebar() {
    // A part of the page, then its rows. A row's third entry names the part it belongs to.
    const items = [["how", "Pipeline"], ["why", "Method"], ["benchmarks", "Benchmarks"], ["apps", "Applications"],
      ...SITE.apps.groups.flatMap(group => [[group.id, groupName(group)], ...group.parts.flatMap(part => [
        ...(part.title ? [[part.id, part.title]] : []),
        // A part with one row is that row.
        ...(part.rows.length > 1 ? part.rows.map(id => [`world-${id}`, rowOf.get(id).title, part.title ? part.id : group.id]) : [])])]),
      ["examples", "Examples"]];
    const links = items.map(([id, name, sub]) =>
      el("a", { href: `#${id}`, class: sub ? "sub" : "" }, el("i", { "aria-hidden": "true" }), el("span", { text: name })));
    const list = el("div", { class: "side-list", id: "sideList" }, ...links);
    // The rail shows every link as a dash, so its links share the height of the window.
    list.style.setProperty("--n", links.length);
    const name = el("span");
    const button = el("button", { class: "side-now", type: "button", "aria-expanded": "false", "aria-controls": "sideList" });
    button.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h8M2 12h12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
    button.append(name);
    const side = el("nav", { class: "side", "aria-label": "Sections" }, list, button);
    $("main").before(side);

    const targets = items.map(([id]) => document.getElementById(id));
    let now = -1, asked = false;
    function look() {
      asked = false;
      const line = Math.min(260, innerHeight * .35), end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      let next = 0;
      targets.forEach((target, i) => {
        // What did not load has no place on the page, and no link.
        const shown = target && target.getClientRects().length > 0;
        links[i].hidden = !shown;
        if (shown && (end || target.getBoundingClientRect().top <= line)) next = i;
      });
      side.classList.toggle("start", scrollY < innerHeight * .6);
      if (next === now) return;
      now = next;
      links.forEach((link, i) => {
        i === now ? link.setAttribute("aria-current", "true") : link.removeAttribute("aria-current");
        link.classList.toggle("within", Boolean(items[now][2]) && items[i][0] === items[now][2]);
      });
      name.textContent = items[now][1];
    }
    const ask = () => { if (!asked) { asked = true; requestAnimationFrame(look); } };
    addEventListener("scroll", ask, { passive: true });
    new ResizeObserver(ask).observe(document.body);

    function open(on) {
      side.classList.toggle("open", on);
      button.setAttribute("aria-expanded", String(on));
    }
    button.addEventListener("click", () => open(!side.classList.contains("open")));
    list.addEventListener("click", event => {
      const link = event.target.closest("a");
      if (!link) return;
      open(false);
      // The address does not change when the same link is used again, so nothing else would answer.
      if (link.hash === location.hash) follow();
    });
    document.addEventListener("pointerdown", event => { if (!side.contains(event.target)) open(false); });
    side.addEventListener("keydown", event => {
      if (event.key !== "Escape" || !side.classList.contains("open")) return;
      open(false);
      button.focus();
    });
    look();

    // Open the rail once per visit, so it explains itself before it folds away.
    try {
      if (sessionStorage.getItem("side")) return;
      sessionStorage.setItem("side", "1");
    } catch (err) { return; }
    side.classList.add("peek");
    setTimeout(() => side.classList.remove("peek"), 2000);
  }

  // Hide the top nav once scrolled down; reveal when the pointer nears the top edge (or on touch scroll-up).
  function autohideNav() {
    const nav = $(".nav");
    if (!nav) return;
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    let near = false, over = false, lastY = scrollY, touchShow = false;
    function sync() {
      const hide = scrollY >= 96 && !near && !over && (fine.matches || !touchShow);
      nav.classList.toggle("away", hide);
    }
    addEventListener("scroll", () => {
      const y = scrollY;
      if (!fine.matches) {
        if (y < lastY - 8) touchShow = true;
        else if (y > lastY + 4) touchShow = false;
      }
      lastY = y;
      sync();
    }, { passive: true });
    addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      const next = e.clientY <= 84;
      if (next !== near) { near = next; sync(); }
    }, { passive: true });
    document.addEventListener("mouseleave", () => { if (near) { near = false; sync(); } });
    nav.addEventListener("pointerenter", () => { over = true; sync(); });
    nav.addEventListener("pointerleave", () => { over = false; sync(); });
    sync();
  }
  autohideNav();

  // Keep old links working when a section moves or a comparison is replaced.
  const oldRows = new Map([
    ["world-portrait", "world-editing"], ["world-cause", "world-dynamics"],
    ["world-laws", "world-thermal"], ["world-microfluidics", "world-fluids"],
    ["world-micro", "world-chemistry"],
    ["case-W10", "world-waves"],
    ["case-B08", "world-fields"],
    ["case-V07", "world-reasoning"], ["case-M02", "world-chemistry"],
    ["case-E14", "case-E19"]
  ]);
  function follow() {
    const id = location.hash.slice(1), key = oldRows.get(id) || id;
    if (key !== id && caseLinks.has(key)) history.replaceState(history.state, "", "#" + key);
    const target = caseLinks.get(key)?.() || document.getElementById(key);
    if (!target) return;
    // A link to a row, or to a case of it, opens its stage.
    reveals.get(target.closest(".wm"))?.();
    target.scrollIntoView();
  }
  addEventListener("hashchange", follow);

  const read = name => fetch(`data/${name}.json${BUILD}`).then(r => r.json());
  Promise.all([read("outlines"), read("cuts"), read("simulation").catch(() => null)])
    .then(([outlines, cuts, records]) => {
      for (const [id, cut] of Object.entries(cuts)) if (cut.rev) revisions.set(id, cut.rev);
      hero(outlines, cuts);
      pipeline($("#method"), SITE.method, outlines, cuts);
      bench();
      apps(cuts, records, outlines);
      wall(cuts, records);
      sidebar();
      follow();
    });
})();
