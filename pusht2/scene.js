import { shape, jaw } from './world.js';

const COLORS = ['#ffa935', '#4ddcc5', '#ff6f9f'];
const IDS = ['#ff0000', '#00ff00', '#0000ff'];
const image = async (name) => {
  const im = new Image();
  im.src = window.PUSHT_PACK?.images[name] || new URL('scene/' + name + '.png', import.meta.url);
  await im.decode();
  return im;
};
function tinted(im, color) {
  const tmp = document.createElement('canvas');
  tmp.width = im.width;
  tmp.height = im.height;
  const ctx = tmp.getContext('2d');
  ctx.drawImage(im, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, im.width, im.height);
  return tmp;
}
function shadow(im, blur, opacity) {
  const tmp = document.createElement('canvas');
  tmp.width = im.width + 80;
  tmp.height = im.height + 80;
  const ctx = tmp.getContext('2d');
  ctx.filter = 'blur(' + blur + 'px)';
  ctx.globalAlpha = opacity;
  ctx.drawImage(tinted(im, '#281710'), 40, 40);
  return tmp;
}
function local(ctx, pose, draw) {
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.a);
  draw();
  ctx.restore();
}
function border(ctx, coords, color) {
  ctx.beginPath();
  coords.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
}
function cylinder(c, x, length, r, stops) {
  const shade = c.createLinearGradient(0, -r, 0, r);
  stops.forEach((color, i) => shade.addColorStop(i / (stops.length - 1), color));
  c.fillStyle = shade;
  c.fillRect(x, -r, length, 2 * r);
}
function mainCable(c, base, dy, width, color) {
  c.beginPath();
  c.moveTo(base, dy);
  c.bezierCurveTo(base + 24, dy + 34, -235, 124, -193, 76);
  c.lineCap = 'round';
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function shortWristWire(c) {
  c.beginPath();
  c.moveTo(-242, 16);
  c.bezierCurveTo(-234, 64, -212, 82, -190, 64);
  c.lineCap = 'round';
  c.strokeStyle = '#1c1d1b';
  c.lineWidth = 2.8;
  c.stroke();
}
function linkage(ctx, pose, a, idColor) {
  const width = 896,
    side = a.sign,
    fromRail = side === 1 ? pose.x : width - pose.x;
  const base = -Math.max(258, fromRail + 5);
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.scale(side, side);
  const elbow = (base - 202) * 0.5;
  const sag = 42 - Math.min(45, Math.max(0, fromRail - 315) * 0.13);
  if (idColor) {
    ctx.fillStyle = idColor;
    ctx.fillRect(base, -29, elbow - base + 6, 58);
    ctx.fillRect(elbow, -21, -192 - elbow, 42);
    ctx.fillRect(-250, -28, 47, 56);
    mainCable(ctx, base, sag, 6.5, idColor);
  } else {
    ctx.save();
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 12;
    ctx.shadowColor = '#261a1475';
    ctx.fillStyle = '#161816';
    ctx.fillRect(base, -21, -196 - base, 42);
    ctx.restore();
    // Stepped anodized telescoping shaft + outer housing + machined coupler
    cylinder(ctx, elbow - 4, -192 - (elbow - 4), 21, [
      '#181917',
      '#2c2e2a',
      '#393b36',
      '#252723',
      '#171916',
      '#111310',
    ]);
    cylinder(ctx, base, elbow - base + 8, 28, [
      '#10120f',
      '#1e211c',
      '#292b25',
      '#191b16',
      '#10120f',
      '#0a0c09',
    ]);
    cylinder(ctx, elbow + 1, 6, 29, ['#121310', '#383933', '#232520', '#0f100e']);
    cylinder(ctx, -252, 54, 26, ['#11120f', '#292b26', '#151713', '#0d0e0c']);
    for (const y of [-13, 13]) {
      ctx.beginPath();
      ctx.arc(-243, y, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = '#434540';
      ctx.fill();
    }
    shortWristWire(ctx);
    ctx.save();
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 9;
    ctx.shadowColor = '#261a1438';
    mainCable(ctx, base, sag, 6.2, '#232321');
    ctx.restore();
    mainCable(ctx, base, sag, 3.2, '#3a3a37');
    mainCable(ctx, base, sag - 0.6, 1.1, '#4f4f4b');
  }
  ctx.restore();
}
export async function loadScene() {
  const scene =
    window.PUSHT_PACK?.scene ||
    (await (await fetch(new URL('scene/scene.json', import.meta.url))).json());
  const [plate, ...sprites] = await Promise.all(['plate', 'left', 'right', 'block'].map(image));
  const parts = sprites.map((im, i) => ({
    im,
    shade: shadow(im, i === 2 ? 10 : 13, i === 2 ? 0.24 : 0.36),
    contact: shadow(im, i === 2 ? 2 : 4, i === 2 ? 0.33 : 0.18),
  }));
  const params = [...scene.arms, scene.block];
  function draw(ctx, state, mode = 'scene') {
    const [w, h] = scene.size;
    ctx.save();
    ctx.setTransform(ctx.canvas.width / w, 0, 0, ctx.canvas.height / h, 0, 0);
    const ids = mode === 'ids';
    if (ids) {
      ctx.fillStyle = 'black';
      ctx.fillRect(0, 0, w, h);
    } else ctx.drawImage(plate, 0, 0);
    const poses = [...state.arms, state.block];
    for (const i of [2, 0, 1]) {
      const p = poses[i],
        a = params[i],
        s = parts[i];
      if (i !== 2) linkage(ctx, p, a, ids ? IDS[i] : null);
      if (!ids) {
        ctx.save();
        ctx.translate((p.x - w * 0.5) * 0.045, i === 2 ? 6 : 14);
        local(ctx, p, () => ctx.drawImage(s.shade, a.dx - 40, a.dy - 40));
        ctx.restore();
        ctx.save();
        ctx.translate(1, i === 2 ? 2 : 5);
        local(ctx, p, () => ctx.drawImage(s.contact, a.dx - 40, a.dy - 40));
        ctx.restore();
      }
      local(ctx, p, () => {
        ctx.drawImage(ids ? (s.id ??= tinted(s.im, IDS[i])) : s.im, a.dx, a.dy);
        if (mode === 'masks') {
          ctx.globalAlpha = 0.62;
          ctx.drawImage((s.tint ??= tinted(s.im, COLORS[i])), a.dx, a.dy);
          ctx.globalAlpha = 1;
          border(ctx, i === 2 ? shape(scene) : jaw(a), COLORS[i]);
        }
      });
    }
    ctx.restore();
  }
  return { scene, draw };
}
