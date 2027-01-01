// PushT2: 120 Hz Planck.js physics in browser + sub-20ms FLUX.1-distilled partial-denoised grippers on 2x RTX 3090.
import './vendor/planck.min.js';
import { PushWorld, KEYS, HZ, shape, command } from './world.js';
import { loadScene } from './scene.js';
import { overlap, threshold } from './goal.js';

const defaults = { x: 620, y: 160, degrees: 36, visible: true };
const storeKey = 'code-as-causality.pusht2.target.1';
const backendStoreKey = 'code-as-causality.pusht2.backend.1';
const radians = (degrees) => (degrees * Math.PI) / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const headerDecoder = new TextDecoder();

function controls(side, keys) {
  const tag = document.createElement('div');
  tag.className = 'pt-hand pt-' + side.toLowerCase();
  tag.setAttribute('role', 'group');
  tag.setAttribute('aria-label', side + ' arm');
  const label = document.createElement('div');
  label.className = 'pt-label';
  label.textContent = side + ' arm';
  tag.append(label);
  const dirs = ['up', 'left', 'down', 'right'];
  for (const [i, k] of [...keys].entries()) {
    const key = document.createElement('button');
    key.className = 'pt-key';
    key.type = 'button';
    key.dataset.key = k;
    key.textContent = k.toUpperCase();
    key.setAttribute('aria-label', side + ' arm ' + dirs[i] + ' (' + key.textContent + ')');
    key.setAttribute('aria-keyshortcuts', k);
    tag.append(key);
  }
  return tag;
}

function mount(root) {
  root.innerHTML = `
    <div class="pt-panel">
      <div class="pt-head">
        <div class="pt-title">
          <svg viewBox="0 0 32 32" aria-hidden="true"><path transform="rotate(15 16 16)" d="M3 4H29V11H19.5V29H12.5V11H3Z"/></svg>
          <span role="heading" class="pt-name">T Pushing · Partial Denoising</span>
          <span class="pt-badge" data-gpu-badge><span class="pt-dot"></span><span data-gpu-text>Connecting GPUs…</span></span>
        </div>
        <div class="pt-tools">
          <button type="button" class="pt-tool" data-flux-toggle aria-pressed="true" title="Toggle partial-denoised photorealistic grippers vs pure code draft">
            <span>FLUX.1 Grippers</span>
          </button>
          <button type="button" class="pt-tool" data-gpu-config aria-expanded="false" title="Configure remote 2x RTX 3090 backend & quality preset">
            <span>GPU Settings</span>
          </button>
          <button type="button" class="pt-tool" data-edit aria-expanded="false" aria-controls="pt-settings">
            <span>Edit target</span>
          </button>
          <button type="button" class="pt-tool" data-reset aria-keyshortcuts="r" title="Reset the arms and block (R)">
            Reset
          </button>
          <button type="button" class="pt-tool" data-cancel hidden>Cancel</button>
          <button type="button" class="pt-tool pt-accent" data-done hidden>Done</button>
        </div>
      </div>
      <div class="pt-gpu-drawer" data-drawer hidden>
        <label for="pt-backend-url"><strong>2× RTX 3090 URL</strong></label>
        <input id="pt-backend-url" type="url" placeholder="https://....trycloudflare.com" spellcheck="false">
        <label>Preset
          <select data-profile>
            <option value="realtime">Real-Time Distilled FlowEdit (&lt;18 ms, 2× 3090)</option>
            <option value="flowedit">2-Branch FlowEdit (~19 ms, λ=0.20)</option>
            <option value="ultrafast">Ultra-Fast Low-Bandwidth (&lt;16 ms, Q84)</option>
            <option value="quality">Stage 1 FLUX.1-dev Quality (14/28 steps, λ=0.22)</option>
          </select>
        </label>
        <button type="button" class="pt-tool pt-accent" data-connect>Connect</button>
      </div>
      <div class="pt-stage">
        <div class="pt-window">
          <canvas width="896" height="768" tabindex="0" aria-label="Two robot arms and a pink T on a table" aria-describedby="pt-guide"></canvas>
          <div class="pt-mode-chip" data-chip>Code physics · Connecting FLUX.1…</div>
          <div class="pt-loading" role="status">Loading table…</div>
          <div class="pt-success" role="status" hidden>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8"/></svg>
            Target reached
          </div>
        </div>
      </div>
      <div class="pt-bottom">
        <p id="pt-guide"></p>
        <div id="pt-settings" hidden>
          <span class="pt-help">Drag the outline to move it.</span>
          <label class="pt-slider">Angle <input type="range" min="-180" max="180" step="1" aria-label="Target angle"><output></output></label>
          <label class="pt-show"><input type="checkbox"> Show target</label>
          <button class="pt-default" type="button">Use default</button>
        </div>
      </div>
    </div>`;
  const $ = (sel) => root.querySelector(sel);
  $('.pt-name').setAttribute('aria-level', root.matches('main') ? '1' : '2');
  $('.pt-stage').prepend(controls('Left', 'wasd'));
  $('.pt-stage').append(controls('Right', 'ijkl'));
  return $;
}

function constrain(scene, goal) {
  goal.degrees = clamp(Math.round(goal.degrees), -180, 180);
  const a = radians(goal.degrees);
  const rows = shape(scene);
  const xs = rows.map(([x, y]) => x * Math.cos(a) - y * Math.sin(a));
  const ys = rows.map(([x, y]) => x * Math.sin(a) + y * Math.cos(a));
  const [l, t, r, b] = scene.bounds;
  goal.x = clamp(goal.x, l + 5 - Math.min(...xs), r - 5 - Math.max(...xs));
  goal.y = clamp(goal.y, t + 5 - Math.min(...ys), b - 5 - Math.max(...ys));
  return goal;
}

function savedTarget(scene) {
  try {
    const g = JSON.parse(localStorage.getItem(storeKey));
    if (g && [g.x, g.y, g.degrees].every(Number.isFinite) && typeof g.visible === 'boolean') {
      return constrain(scene, { x: g.x, y: g.y, degrees: g.degrees, visible: g.visible });
    }
  } catch {}
  return { ...defaults };
}

function drawTarget(ctx, scene, goal, editing, reached) {
  ctx.save();
  ctx.translate(goal.x, goal.y);
  ctx.rotate(radians(goal.degrees));
  ctx.beginPath();
  for (const [x, y] of shape(scene)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.fillStyle = reached ? '#ffffff0d' : editing ? '#97d4ff66' : '#ffffff3d';
  ctx.fill();
  if (!reached) ctx.setLineDash([14, 9]);
  ctx.strokeStyle = reached ? '#146044' : editing ? '#1759ba' : '#26303ead';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = reached ? '#9affcf' : '#fff';
  ctx.stroke();
  if (editing) {
    ctx.rotate(-radians(goal.degrees));
    ctx.fillStyle = '#165ec4';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.setLineDash([]);
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.stroke(
      new Path2D('M-12 0H12M0 -12V12M-8 -4l-4 4 4 4M8 -4l4 4-4 4M-4 -8l4-4 4 4M-4 8l4 4 4-4'),
    );
  }
  ctx.restore();
}

function poseMatches(a, b, posTol = 2.5, angTol = 0.02) {
  if (!a || !b) return false;
  if (
    Math.hypot(a.block.x - b.block.x, a.block.y - b.block.y) > posTol ||
    Math.abs((a.block.a || 0) - (b.block.a || 0)) > angTol
  )
    return false;
  for (let i = 0; i < 2; i++) {
    if (Math.hypot(a.arms[i].x - b.arms[i].x, a.arms[i].y - b.arms[i].y) > posTol) return false;
  }
  return true;
}

function poseSignature(s) {
  return [
    s.block.x.toFixed(1),
    s.block.y.toFixed(1),
    (s.block.a || 0).toFixed(3),
    s.arms[0].x.toFixed(1),
    s.arms[0].y.toFixed(1),
    s.arms[1].x.toFixed(1),
    s.arms[1].y.toFixed(1),
  ].join('|');
}

function formatMs(ms) {
  return ms < 20 ? ms.toFixed(1) : String(Math.round(ms));
}

async function resolveInitialBackend() {
  const params = new URLSearchParams(location.search);
  if (params.get('backend')) return params.get('backend').replace(/\/+$/, '');
  try {
    const saved = localStorage.getItem(backendStoreKey);
    if (saved) return saved.replace(/\/+$/, '');
  } catch {}
  try {
    const ep = await (await fetch(new URL('endpoint.json', import.meta.url), { cache: 'no-store' })).json();
    if (ep?.backend_url) return ep.backend_url.replace(/\/+$/, '');
  } catch {}
  try {
    const r = await fetch('/api/health', { cache: 'no-store' });
    if (r.ok) return location.origin;
  } catch {}
  return '';
}

async function play(root) {
  const $ = mount(root);
  const canvas = $('canvas'),
    ctx = canvas.getContext('2d', { alpha: false });
  const buttons = [...root.querySelectorAll('[data-key]')];
  const keys = new Set(),
    held = new Map(),
    pulses = new Map(),
    fingers = new Map();
  const angle = $('input[type=range]'),
    visible = $('input[type=checkbox]');
  const guide = $('#pt-guide'),
    success = $('.pt-success'),
    chip = $('[data-chip]'),
    gpuBadge = $('[data-gpu-badge]'),
    gpuText = $('[data-gpu-text]'),
    fluxToggle = $('[data-flux-toggle]'),
    gpuConfigBtn = $('[data-gpu-config]'),
    drawer = $('[data-drawer]'),
    urlInput = $('#pt-backend-url'),
    profileSelect = $('[data-profile]'),
    connectBtn = $('[data-connect]');

  const { scene, draw } = await loadScene();
  let goal = savedTarget(scene),
    edit = null,
    drag = null,
    slow = false;
  let world = new PushWorld(scene),
    settling = 0,
    lastKeys = 0,
    frame = 0;
  let last = performance.now(),
    debt = 0;

  // Live sub-20ms partial-denoising stream state
  let useFlux = true;
  let backendUrl = await resolveInitialBackend();
  urlInput.value = backendUrl;
  let ws = null,
    wsConnected = false,
    inFlight = false,
    busyTimer = 0,
    seqCounter = 0,
    lastSentSig = '',
    pendingSendTimer = 0;
  let latestFlux = null; // { state, bitmap, ms, mode }

  const pressed = () => keys.size || held.size || pulses.size || fingers.size;
  const matches = (block) =>
    goal.visible &&
    overlap(scene, block, { x: goal.x, y: goal.y, a: radians(goal.degrees) }) >= threshold;
  let matched = matches(world.snapshot().block);

  function updateGpuStatus(live, busy, label) {
    gpuBadge.classList.toggle('is-live', live);
    gpuBadge.classList.toggle('is-busy', busy);
    gpuText.textContent = label;
  }

  function repaint() {
    const state = world.snapshot();
    // During active sub-20ms streaming (`inFlight`), allow smooth 1-frame pipeline tolerance (`32 px`)
    // so continuous 60 FPS partial-denoised GPU frames stay smoothly visible while moving!
    const tolPos = inFlight && profileSelect.value !== 'quality' ? 32.0 : 2.5;
    const tolAng = inFlight && profileSelect.value !== 'quality' ? 0.25 : 0.02;
    const showDiffused = useFlux && latestFlux && poseMatches(state, latestFlux.state, tolPos, tolAng);
    if (showDiffused) {
      ctx.drawImage(latestFlux.bitmap, 0, 0, canvas.width, canvas.height);
      chip.textContent = `FLUX.1 Partial Denoise · ${formatMs(latestFlux.ms)} ms`;
    } else {
      draw(ctx, state);
      chip.textContent = !useFlux
        ? 'Code Draft Only (FLUX paused)'
        : inFlight
          ? '120 Hz Physics · Rendering grippers on 2× 3090…'
          : wsConnected
            ? '120 Hz Physics · Ready'
            : 'Code Physics (GPU offline)';
    }
    const g = edit || goal;
    const reached = !edit && matched;
    if (edit || g.visible) drawTarget(ctx, scene, g, !!edit, reached);
    if (success.hidden === reached) success.hidden = !reached;
    if (reached) success.classList.toggle('pt-low', goal.y < scene.size[1] / 2);
    for (const [i, b] of buttons.entries()) b.classList.toggle('is-held', !!(lastKeys & (1 << i)));
  }

  async function applyDecodedFrame(hdr, blob) {
    clearTimeout(busyTimer);
    const bmp = await createImageBitmap(blob);
    if (latestFlux?.bitmap?.close) latestFlux.bitmap.close();
    const ms = hdr.info?.wall_ms ?? 0;
    latestFlux = { state: hdr.state, bitmap: bmp, ms, mode: hdr.info?.mode || 'dual_gpu_sdxs_cudagraph' };
    inFlight = false;
    updateGpuStatus(true, false, `2× RTX 3090 · ${formatMs(ms)} ms`);
    repaint();
    // Immediately pipeline newest 120 Hz pose if physics moved while GPU frame was in flight
    const curSig = poseSignature(world.snapshot()) + '|' + profileSelect.value;
    if (useFlux && curSig !== lastSentSig) requestFluxRender(0);
  }

  async function handleBinaryFrame(buf) {
    const bytes = new Uint8Array(buf);
    let nl = -1;
    const scanMax = Math.min(bytes.length, 2048);
    for (let i = 0; i < scanMax; i++) {
      if (bytes[i] === 10) {
        nl = i;
        break;
      }
    }
    if (nl < 0) return;
    const hdr = JSON.parse(headerDecoder.decode(bytes.subarray(0, nl)));
    if (hdr.type !== 'frame') return;
    const blob = new Blob([bytes.subarray(nl + 1)], { type: hdr.mime || 'image/jpeg' });
    await applyDecodedFrame(hdr, blob);
  }

  async function handleJsonReply(data) {
    if (!data?.image_b64) return;
    const bin = atob(data.image_b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: data.mime || 'image/jpeg' });
    await applyDecodedFrame(data, blob);
  }

  async function sendHttpFallback(payload) {
    if (!backendUrl) return;
    try {
      inFlight = true;
      updateGpuStatus(true, true, '2× RTX 3090 · Rendering…');
      repaint();
      const r = await fetch(backendUrl + '/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, binary: false }),
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      wsConnected = true;
      await handleJsonReply(await r.json());
    } catch {
      clearTimeout(busyTimer);
      inFlight = false;
      wsConnected = false;
      updateGpuStatus(false, false, 'GPU offline · Code mode');
      repaint();
    }
  }

  function requestFluxRender(delayMs = 0) {
    if (!useFlux || !backendUrl) return;
    clearTimeout(pendingSendTimer);
    const dispatch = () => {
      if (!useFlux || !backendUrl) return;
      // Keep at most 1 frame in flight on the wire so server always receives the freshest 120 Hz pose with zero queue buildup!
      if (inFlight && ws && ws.readyState === WebSocket.OPEN) return;
      const snap = world.snapshot();
      const sig = poseSignature(snap) + '|' + profileSelect.value;
      if (sig === lastSentSig && latestFlux && poseMatches(snap, latestFlux.state)) return;
      lastSentSig = sig;
      const payload = {
        seq: ++seqCounter,
        tick: snap.tick,
        block: { x: snap.block.x, y: snap.block.y, a: snap.block.a || 0 },
        arms: snap.arms.map((a) => ({ x: a.x, y: a.y, a: a.a || 0 })),
        profile: profileSelect.value,
        format: 'jpeg',
        quality: 90,
        binary: true,
      };
      if (ws && ws.readyState === WebSocket.OPEN) {
        inFlight = true;
        // Avoid flickering green badge on <20ms renders; only show busy state if a slow preset exceeds 140ms
        clearTimeout(busyTimer);
        busyTimer = setTimeout(() => {
          if (inFlight) updateGpuStatus(true, true, '2× RTX 3090 · Rendering…');
        }, 140);
        ws.send(JSON.stringify(payload));
        repaint();
      } else if (!inFlight) {
        sendHttpFallback(payload);
      }
    };
    if (delayMs <= 0) dispatch();
    else pendingSendTimer = setTimeout(dispatch, delayMs);
  }

  function connectBackend(url) {
    backendUrl = (url || '').trim().replace(/\/+$/, '');
    if (ws) {
      try {
        ws.onclose = null;
        ws.close();
      } catch {}
      ws = null;
    }
    clearTimeout(busyTimer);
    wsConnected = false;
    inFlight = false;
    if (!backendUrl) {
      updateGpuStatus(false, false, 'Local Code Only');
      repaint();
      return;
    }
    updateGpuStatus(false, true, 'Connecting 2× 3090…');
    const wsUrl = backendUrl.replace(/^http/, 'ws') + '/ws/render';
    try {
      const sock = new WebSocket(wsUrl);
      sock.binaryType = 'arraybuffer';
      ws = sock;
      sock.onopen = () => {
        wsConnected = true;
        updateGpuStatus(true, false, '2× RTX 3090 · Live');
        lastSentSig = '';
        requestFluxRender(0);
      };
      sock.onmessage = (ev) => {
        if (ev.data instanceof ArrayBuffer) {
          handleBinaryFrame(ev.data).catch(() => {});
          return;
        }
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'frame') handleJsonReply(msg);
          else if (msg.type === 'error') {
            clearTimeout(busyTimer);
            inFlight = false;
            updateGpuStatus(true, false, '2× RTX 3090 · Ready');
          }
        } catch {}
      };
      sock.onerror = () => {
        sendHttpFallback({
          tick: world.snapshot().tick,
          block: world.snapshot().block,
          arms: world.snapshot().arms,
          profile: profileSelect.value,
          format: 'jpeg',
          quality: 90,
        });
      };
      sock.onclose = () => {
        if (ws === sock) {
          clearTimeout(busyTimer);
          wsConnected = false;
          inFlight = false;
          updateGpuStatus(false, false, 'Reconnecting GPUs…');
          setTimeout(() => {
            if (ws === sock && backendUrl) connectBackend(backendUrl);
          }, 3500);
        }
      };
    } catch {
      updateGpuStatus(false, false, 'Invalid GPU URL');
    }
  }

  fluxToggle.onclick = () => {
    useFlux = !useFlux;
    fluxToggle.setAttribute('aria-pressed', String(useFlux));
    if (useFlux) {
      lastSentSig = '';
      requestFluxRender(0);
    }
    repaint();
  };
  gpuConfigBtn.onclick = () => {
    drawer.hidden = !drawer.hidden;
    gpuConfigBtn.setAttribute('aria-expanded', String(!drawer.hidden));
  };
  connectBtn.onclick = () => {
    const val = urlInput.value.trim().replace(/\/+$/, '');
    try {
      if (val) localStorage.setItem(backendStoreKey, val);
      else localStorage.removeItem(backendStoreKey);
    } catch {}
    lastSentSig = '';
    connectBackend(val);
  };
  profileSelect.onchange = () => {
    lastSentSig = '';
    requestFluxRender(0);
  };

  function clear() {
    keys.clear();
    held.clear();
    pulses.clear();
    fingers.clear();
    slow = false;
    lastKeys = 0;
    drag = null;
    canvas.style.cursor = '';
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    debt = 0;
    repaint();
  }
  function reset() {
    world = new PushWorld(scene);
    settling = 0;
    matched = matches(world.snapshot().block);
    latestFlux = null;
    clear();
    lastSentSig = '';
    requestFluxRender(0);
  }

  const resetBtn = $('[data-reset]'),
    editBtn = $('[data-edit]');
  const done = $('[data-done]'),
    cancel = $('[data-cancel]');
  resetBtn.onclick = reset;

  function updateEdit() {
    constrain(scene, edit);
    angle.value = edit.degrees;
    $('output').value = edit.degrees + '°';
    visible.checked = edit.visible;
    repaint();
  }
  function showGuide() {
    guide.innerHTML = goal.visible
      ? '<strong>How to play</strong> Use <kbd>WASD</kbd> / <kbd>IJKL</kbd> or drag either arm to push the pink T into the outline. Partial denoising renders the grippers live in &lt;20 ms on 2× RTX 3090.'
      : '<strong>Free play</strong> Push the T with the keys or drag either arm. Choose <b>Edit target</b> to bring back the outline.';
  }
  function editing(value) {
    edit = value;
    matched = matches(world.snapshot().block);
    clear();
    root.classList.toggle('pt-editing', !!edit);
    editBtn.setAttribute('aria-expanded', String(!!edit));
    editBtn.hidden = resetBtn.hidden = guide.hidden = !!edit;
    done.hidden = cancel.hidden = $('#pt-settings').hidden = !edit;
    for (const b of buttons) b.disabled = !!edit;
    canvas.setAttribute('aria-describedby', edit ? 'pt-settings' : 'pt-guide');
    if (edit) {
      updateEdit();
      canvas.focus({ preventScroll: true });
    } else {
      showGuide();
      editBtn.focus({ preventScroll: true });
      if (world.moving || settling > 0) wake();
    }
  }
  editBtn.onclick = () => editing({ ...goal });
  cancel.onclick = () => editing(null);
  done.onclick = () => {
    goal = edit;
    try {
      localStorage.setItem(storeKey, JSON.stringify(goal));
    } catch {}
    editing(null);
  };
  angle.oninput = () => {
    edit.degrees = Number(angle.value);
    updateEdit();
  };
  visible.onchange = () => {
    edit.visible = visible.checked;
    updateEdit();
  };
  $('.pt-default').onclick = () => {
    edit = { ...defaults };
    updateEdit();
  };

  function sample() {
    const active = new Set([...keys, ...held.values()]);
    let fine = slow;
    for (const [k, q] of pulses) {
      active.add(k);
      const tapFine = q.shift();
      fine ||= tapFine;
      if (!q.length) pulses.delete(k);
    }
    for (const { i, x, y } of fingers.values()) {
      const body = world.arms[i].getPosition();
      const dx = x - 100 * body.x,
        dy = y - 100 * body.y;
      const tolerance = fine ? 1 : 3;
      if (Math.abs(dx) > tolerance) active.add(KEYS[i * 4 + (dx > 0 ? 3 : 1)]);
      if (Math.abs(dy) > tolerance) active.add(KEYS[i * 4 + (dy > 0 ? 2 : 0)]);
    }
    return command(active, fine);
  }
  function animate(now) {
    frame = 0;
    debt += Math.min(0.1, Math.max(0, (now - last) / 1000)) * HZ;
    last = now;
    let advanced = false;
    while (debt >= 1) {
      lastKeys = sample();
      if (lastKeys & 255) settling = 8;
      else if (!world.moving && settling <= 0) {
        debt = 0;
        break;
      } else settling--;
      world.tick(lastKeys);
      advanced = true;
      debt--;
      const before = matched;
      matched = matches(world.snapshot().block);
      if (matched && !before) {
        clear();
        requestFluxRender(0);
        return;
      }
    }
    repaint();
    const stillActive = pressed() || world.moving || settling > 0 || lastKeys & 255;
    if (advanced) {
      // Zero-debounce pipelined streaming: immediately dispatch whenever wire is free!
      requestFluxRender(0);
    }
    if (stillActive) frame = requestAnimationFrame(animate);
  }
  function wake() {
    if (frame || edit || document.hidden || (matched && !pressed())) return;
    last = performance.now();
    debt = 0;
    frame = requestAnimationFrame(animate);
  }
  function tap(key) {
    const q = pulses.get(key) || [];
    for (let i = 0; i < 5; i++) q.push(slow);
    pulses.set(key, q);
    wake();
  }
  function onScreen() {
    const b = canvas.getBoundingClientRect();
    return (
      Math.min(innerHeight, b.bottom) - Math.max(0, b.top) > 0.35 * Math.min(b.height, innerHeight)
    );
  }
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !onScreen()) return;
    if (e.target.closest('input,textarea,select,video,[contenteditable=true]')) return;
    if (edit) {
      if (e.key === 'Escape') {
        e.preventDefault();
        cancel.click();
        return;
      }
      if (e.key === 'Enter' && !e.target.closest('button')) {
        e.preventDefault();
        done.click();
        return;
      }
      const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
        e.key
      ];
      if (delta && e.target !== angle && root.contains(e.target)) {
        e.preventDefault();
        edit.x += delta[0] * (e.shiftKey ? 1 : 5);
        edit.y += delta[1] * (e.shiftKey ? 1 : 5);
        updateEdit();
      }
      return;
    }
    if (e.key === 'Shift') {
      slow = true;
      return;
    }
    if (e.code === 'KeyR' && !e.repeat) {
      reset();
      return;
    }
    if (!/^Key[WASDIJKL]$/.test(e.code)) return;
    e.preventDefault();
    if (!e.repeat) {
      const k = e.code.slice(-1).toLowerCase();
      slow = e.shiftKey;
      keys.add(k);
      tap(k);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'Shift') slow = false;
    if (e.code.startsWith('Key')) keys.delete(e.code.slice(-1).toLowerCase());
  });
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clear();
    else if (world.moving || settling > 0) wake();
  });

  for (const b of buttons) {
    b.onpointerdown = (e) => {
      if (e.button !== 0) return;
      b.setPointerCapture(e.pointerId);
      held.set(e.pointerId, b.dataset.key);
      tap(b.dataset.key);
    };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = (e) => held.delete(e.pointerId);
    b.onclick = (e) => {
      if (e.detail === 0) tap(b.dataset.key);
    };
    b.oncontextmenu = (e) => e.preventDefault();
  }
  function locate(e) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * canvas.width) / rect.width;
    const y = ((e.clientY - rect.top) * canvas.height) / rect.height;
    const distances = world.snapshot().arms.map((p, i) => {
      const ahead = scene.arms[i].sign * (p.x - x);
      return Math.hypot(Math.max(0, -ahead, ahead - 150), p.y - y);
    });
    const i = distances.indexOf(Math.min(...distances));
    return { x, y, i, near: distances[i] < 64 };
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    const { x, y, i, near } = locate(e);
    if (edit) {
      if (drag) return;
      canvas.setPointerCapture(e.pointerId);
      const a = radians(edit.degrees);
      const dx = x - edit.x,
        dy = y - edit.y;
      const u = Math.cos(a) * dx + Math.sin(a) * dy,
        v = -Math.sin(a) * dx + Math.cos(a) * dy;
      const { cap, width, stem, height } = scene.block;
      const inside =
        (Math.abs(u) <= width / 2 + 16 && Math.abs(v) <= cap / 2 + 16) ||
        (Math.abs(u) <= stem / 2 + 16 && v >= 0 && v <= height - cap / 2 + 16);
      drag = { id: e.pointerId, dx: inside ? dx : 0, dy: inside ? dy : 0 };
      edit.x = x - drag.dx;
      edit.y = y - drag.dy;
      updateEdit();
      canvas.style.cursor = 'grabbing';
    } else if (near && ![...fingers.values()].some((p) => p.i === i)) {
      canvas.setPointerCapture(e.pointerId);
      const p = world.snapshot().arms[i];
      fingers.set(e.pointerId, { i, x: p.x, y: p.y, dx: x - p.x, dy: y - p.y });
      canvas.style.cursor = 'grabbing';
      wake();
    }
  };
  canvas.onpointermove = (e) => {
    const p = locate(e),
      finger = fingers.get(e.pointerId);
    if (edit && drag?.id === e.pointerId) {
      edit.x = p.x - drag.dx;
      edit.y = p.y - drag.dy;
      updateEdit();
    } else if (finger) {
      finger.x = p.x - finger.dx;
      finger.y = p.y - finger.dy;
    } else if (!drag && !fingers.size) canvas.style.cursor = edit ? 'move' : p.near ? 'grab' : '';
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => {
        if (drag?.id === e.pointerId) drag = null;
        fingers.delete(e.pointerId);
        canvas.style.cursor = '';
      };
  canvas.oncontextmenu = (e) => e.preventDefault();

  showGuide();
  repaint();
  $('.pt-loading').hidden = true;
  root.dataset.ready = 'true';
  if (backendUrl) connectBackend(backendUrl);
  else updateGpuStatus(false, false, 'Set 2× 3090 URL');
}

const root = document.querySelector('[data-pusht2]');
if (root) {
  play(root).catch((error) => {
    console.error(error);
    const message = root.querySelector('.pt-loading') || root;
    message.textContent = 'The table could not load. ';
  });
}
