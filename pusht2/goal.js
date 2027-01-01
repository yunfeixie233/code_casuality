// Optional placement exercise. Its geometry stays out of camera frames,
// segmentation inputs, the solver and the diffusion reference.
import { shape } from './world.js';

export const target = { x: 316, y: 333, a: (-26 * Math.PI) / 180 };
export const threshold = 0.9;

function rectangles(scene, pose) {
  const s = Math.sin(pose.a || 0),
    c = Math.cos(pose.a || 0);
  const corners = shape(scene).map(([x, y]) => [pose.x + x * c - y * s, pose.y + x * s + y * c]);
  // The cap and stem have disjoint interiors. Both wind clockwise on screen.
  return [
    [0, 1, 2, 7],
    [6, 3, 4, 5],
  ].map((indices) => indices.map((i) => corners[i]));
}

function area(poly) {
  let doubleArea = 0;
  for (const [i, [x, y]] of poly.entries()) {
    const [u, v] = poly[(i + 1) % poly.length];
    doubleArea += x * v - u * y;
  }
  return Math.abs(doubleArea) * 0.5;
}

// Sutherland–Hodgman clipping of two convex pieces. No pixel readback is
// required. A covered part of the T still counts towards placement.
function intersection(a, b) {
  let poly = a;
  for (const [i, [x, y]] of b.entries()) {
    if (poly.length < 3) return 0;
    const [u, v] = b[(i + 1) % b.length];
    const distance = ([px, py]) => (u - x) * (py - y) - (v - y) * (px - x);
    const input = poly;
    poly = [];
    let last = input.at(-1),
      d = distance(last);
    for (const p of input) {
      const e = distance(p);
      if (d >= 0 !== e >= 0) {
        const f = d / (d - e);
        poly.push([last[0] + (p[0] - last[0]) * f, last[1] + (p[1] - last[1]) * f]);
      }
      if (e >= 0) poly.push(p);
      last = p;
      d = e;
    }
  }
  return area(poly);
}
export function overlap(scene, pose, goal = target) {
  const a = rectangles(scene, pose),
    b = rectangles(scene, goal);
  let common = 0;
  for (const part of a) for (const section of b) common += intersection(part, section);
  const total = 2 * (area(a[0]) + area(a[1]));
  return Math.max(0, Math.min(1, common / (total - common)));
}
