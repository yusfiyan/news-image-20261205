// THE WORLD IN ONE DAY — Saturday 5 December 2026
// A one-page newspaper front page, drawn entirely from code.
// No image files, no font files, no network, fully deterministic.
//
// Run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Output: <MAKEFUN_OUTPUT_DIR>/entry.png  (1024 x 1024, RGBA PNG)

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 1024;
const H = 1024;

type RGBA = [number, number, number, number];

const PAPER: RGBA = [247, 241, 227, 255]; // warm newsprint
const PANEL: RGBA = [238, 229, 208, 255]; // slightly darker panel
const INK: RGBA = [22, 22, 22, 255]; // near-black ink
const RED: RGBA = [193, 39, 45, 255]; // the one red accent
const GRAY: RGBA = [140, 140, 140, 255]; // smoke grey
const LGRAY: RGBA = [188, 188, 188, 255]; // light smoke
const GOLD: RGBA = [212, 160, 40, 255]; // tiny gold dots on a flag

// ---------------------------------------------------------------------------
// Pixel buffer + canvas helpers
// ---------------------------------------------------------------------------

const buf = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) {
  buf[i * 4] = PAPER[0];
  buf[i * 4 + 1] = PAPER[1];
  buf[i * 4 + 2] = PAPER[2];
  buf[i * 4 + 3] = 255;
}

function px(x: number, y: number, c: RGBA): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 4;
  buf[o] = c[0];
  buf[o + 1] = c[1];
  buf[o + 2] = c[2];
  buf[o + 3] = 255;
}

function rect(x: number, y: number, w: number, h: number, c: RGBA): void {
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) px(i, j, c);
  }
}

function outline(x: number, y: number, w: number, h: number, c: RGBA, t: number): void {
  rect(x, y, w, t, c);
  rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c);
  rect(x + w - t, y, t, h, c);
}

function line(x0: number, y0: number, x1: number, y1: number, c: RGBA): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function circle(cx: number, cy: number, r: number, c: RGBA): void {
  for (let y = cy - r; y <= cy + r; y++) {
    const dy = y - cy;
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let x = cx - dx; x <= cx + dx; x++) px(x, y, c);
  }
}

function fillPoly(pts: Array<[number, number]>, c: RGBA): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  for (let y = Math.ceil(minY); y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        const t = (y - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + t * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.ceil(xs[k]);
      const x1 = Math.floor(xs[k + 1]);
      for (let x = x0; x <= x1; x++) px(x, y, c);
    }
  }
}

function starPoints(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  points: number,
): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    out.push([Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Pixel font: my own 7 x 9 glyphs, drawn from scratch.
// Each glyph is 9 rows of 7 characters. '#' = ink, '.' = empty.
// Advance is 8 columns (7 glyph + 1 space).
// ---------------------------------------------------------------------------

const FONT: Record<string, string[]> = {
  A: [
    '..###..',
    '.#...#.',
    '#.....#',
    '#.....#',
    '#######',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
  ],
  B: [
    '######.',
    '#.....#',
    '#.....#',
    '#.....#',
    '######.',
    '#.....#',
    '#.....#',
    '#.....#',
    '######.',
  ],
  C: [
    '..####.',
    '.#....#',
    '#......',
    '#......',
    '#......',
    '#......',
    '#......',
    '.#....#',
    '..####.',
  ],
  D: [
    '#####..',
    '#....#.',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#....#.',
    '#####..',
  ],
  E: [
    '#######',
    '#......',
    '#......',
    '#......',
    '#####..',
    '#......',
    '#......',
    '#......',
    '#######',
  ],
  F: [
    '#######',
    '#......',
    '#......',
    '#......',
    '#####..',
    '#......',
    '#......',
    '#......',
    '#......',
  ],
  G: [
    '..####.',
    '.#....#',
    '#......',
    '#......',
    '#..###.',
    '#....#.',
    '#....#.',
    '.#...#.',
    '..###..',
  ],
  H: [
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#######',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
  ],
  I: [
    '.#####.',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '.#####.',
  ],
  J: [
    '..####.',
    '.....#.',
    '.....#.',
    '.....#.',
    '.....#.',
    '.....#.',
    '#....#.',
    '.#...#.',
    '..###..',
  ],
  K: [
    '#....#.',
    '#...#..',
    '#..#...',
    '#.#....',
    '##.....',
    '#.#....',
    '#..#...',
    '#...#..',
    '#....#.',
  ],
  L: [
    '#......',
    '#......',
    '#......',
    '#......',
    '#......',
    '#......',
    '#......',
    '#......',
    '#######',
  ],
  M: [
    '#.....#',
    '##...##',
    '#.#.#.#',
    '#.#.#.#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
  ],
  N: [
    '#.....#',
    '##....#',
    '#.#...#',
    '#..#..#',
    '#...#.#',
    '#....##',
    '#.....#',
    '#.....#',
    '#.....#',
  ],
  O: [
    '..###..',
    '.#...#.',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '.#...#.',
    '..###..',
  ],
  P: [
    '######.',
    '#.....#',
    '#.....#',
    '#.....#',
    '######.',
    '#......',
    '#......',
    '#......',
    '#......',
  ],
  Q: [
    '..###..',
    '.#...#.',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#..#..#',
    '.#.#..#',
    '..##.#.',
  ],
  R: [
    '######.',
    '#.....#',
    '#.....#',
    '#.....#',
    '######.',
    '#.#....',
    '#..#...',
    '#...#..',
    '#....#.',
  ],
  S: [
    '..####.',
    '.#....#',
    '#......',
    '#......',
    '..###..',
    '.....#.',
    '.....#.',
    '#....#.',
    '.####..',
  ],
  T: [
    '#######',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
  ],
  U: [
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '.#...#.',
    '..###..',
  ],
  V: [
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '.#...#.',
    '.#...#.',
    '..#.#..',
  ],
  W: [
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.#.#.#',
    '#.#.#.#',
    '##...##',
    '#.....#',
  ],
  X: [
    '#.....#',
    '.#...#.',
    '..#.#..',
    '...#...',
    '...#...',
    '...#...',
    '..#.#..',
    '.#...#.',
    '#.....#',
  ],
  Y: [
    '#.....#',
    '#.....#',
    '.#...#.',
    '..#.#..',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
  ],
  Z: [
    '#######',
    '.....#.',
    '....#..',
    '...#...',
    '..#....',
    '.#.....',
    '#......',
    '#......',
    '#######',
  ],
  '0': [
    '..###..',
    '.#...#.',
    '#...#.#',
    '#..#..#',
    '#.#...#',
    '##....#',
    '#.....#',
    '.#...#.',
    '..###..',
  ],
  '1': [
    '...#...',
    '..##...',
    '.#.#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '.#####.',
  ],
  '2': [
    '..###..',
    '.#...#.',
    '.....#.',
    '....#..',
    '...#...',
    '..#....',
    '.#.....',
    '#......',
    '#######',
  ],
  '3': [
    '#####..',
    '....#..',
    '....#..',
    '....#..',
    '.####..',
    '....#..',
    '....#..',
    '....#..',
    '#####..',
  ],
  '4': [
    '....#..',
    '...##..',
    '..#.#..',
    '.#..#..',
    '#...#..',
    '#######',
    '....#..',
    '....#..',
    '....#..',
  ],
  '5': [
    '#######',
    '#......',
    '#......',
    '#####..',
    '....#..',
    '....#..',
    '....#..',
    '#...#..',
    '.###...',
  ],
  '6': [
    '..###..',
    '.#.....',
    '#......',
    '#......',
    '#####..',
    '#....#.',
    '#....#.',
    '.#...#.',
    '..###..',
  ],
  '7': [
    '#######',
    '.....#.',
    '....#..',
    '...#...',
    '..#....',
    '.#.....',
    '#......',
    '#......',
    '#......',
  ],
  '8': [
    '..###..',
    '.#...#.',
    '#.....#',
    '.#...#.',
    '..###..',
    '#.....#',
    '#.....#',
    '.#...#.',
    '..###..',
  ],
  '9': [
    '..###..',
    '.#...#.',
    '#....#.',
    '#....#.',
    '.#####.',
    '.....#.',
    '.....#.',
    '#....#.',
    '.###...',
  ],
  ' ': [
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
  ],
  '.': [
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '..##...',
    '..##...',
  ],
  ',': [
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '..##...',
    '..##...',
    '.#.....',
  ],
  ':': [
    '.......',
    '..##...',
    '..##...',
    '.......',
    '.......',
    '.......',
    '..##...',
    '..##...',
    '.......',
  ],
  ';': [
    '.......',
    '..##...',
    '..##...',
    '.......',
    '.......',
    '.......',
    '..##...',
    '..##...',
    '.#.....',
  ],
  '!': [
    '..#....',
    '..#....',
    '..#....',
    '..#....',
    '..#....',
    '..#....',
    '.......',
    '..#....',
    '..#....',
  ],
  '?': [
    '..###..',
    '.#...#.',
    '.....#.',
    '....#..',
    '...#...',
    '.......',
    '...#...',
    '...#...',
    '.......',
  ],
  "'": [
    '..#....',
    '..#....',
    '.#.....',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
  ],
  '"': [
    '.#..#..',
    '.#..#..',
    '.#..#..',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
  ],
  '-': [
    '.......',
    '.......',
    '.......',
    '.......',
    '.#####.',
    '.......',
    '.......',
    '.......',
    '.......',
  ],
  '(': [
    '....#..',
    '...#...',
    '..#....',
    '..#....',
    '..#....',
    '..#....',
    '..#....',
    '...#...',
    '....#..',
  ],
  ')': [
    '..#....',
    '...#...',
    '....#..',
    '....#..',
    '....#..',
    '....#..',
    '....#..',
    '...#...',
    '..#....',
  ],
  '%': [
    '##...#.',
    '##..#..',
    '....#..',
    '...#...',
    '..#....',
    '.#.....',
    '#...##.',
    '#...##.',
    '.......',
  ],
  '/': [
    '.....#.',
    '....#..',
    '....#..',
    '...#...',
    '...#...',
    '..#....',
    '..#....',
    '.#.....',
    '#......',
  ],
  '+': [
    '.......',
    '...#...',
    '...#...',
    '.#####.',
    '...#...',
    '...#...',
    '.......',
    '.......',
    '.......',
  ],
  '&': [
    '..###..',
    '.#...#.',
    '.#...#.',
    '..##...',
    '.#.#...',
    '#..#...',
    '#...#..',
    '.#...#.',
    '..###..',
  ],
  $: [
    '...#...',
    '.#####.',
    '#..#...',
    '#..#...',
    '.####..',
    '...#.#.',
    '...#.#.',
    '.#####.',
    '...#...',
  ],
  '•': [
    '.......',
    '.......',
    '.......',
    '.###...',
    '.###...',
    '.###...',
    '.......',
    '.......',
    '.......',
  ],
  '=': [
    '.......',
    '.......',
    '.#####.',
    '.......',
    '.#####.',
    '.......',
    '.......',
    '.......',
    '.......',
  ],
};

function textWidth(s: string, scale: number): number {
  if (s.length === 0) return 0;
  return s.length * 8 * scale - scale;
}

function drawChar(ch: string, x: number, y: number, scale: number, c: RGBA): void {
  const g = FONT[ch] ?? FONT[' '];
  for (let r = 0; r < 9; r++) {
    const row = g[r];
    for (let col = 0; col < 7; col++) {
      if (row[col] === '#') {
        rect(x + col * scale, y + r * scale, scale, scale, c);
      }
    }
  }
}

function drawText(s: string, x: number, y: number, scale: number, c: RGBA): void {
  let cx = x;
  for (const ch of s) {
    drawChar(ch, cx, y, scale, c);
    cx += 8 * scale;
  }
}

function drawTextCentered(s: string, cx: number, y: number, scale: number, c: RGBA): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}

function wrapText(s: string, scale: number, maxW: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur === '' ? w : cur + ' ' + w;
    if (textWidth(test, scale) <= maxW || cur === '') {
      cur = test;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------------------
// Illustrations
// ---------------------------------------------------------------------------

// Lead art: a bitcoin price chart crashing — descending bars under a steep
// red falling line with a down arrow, on the lead story's wide strip.
function drawLeadChart(x0: number, y0: number, w: number, baseY: number): void {
  // axes
  rect(x0, y0, 3, baseY - y0, INK);
  rect(x0, baseY, w, 3, INK);
  // descending bars, ink first, the last three red
  const heights = [52, 49, 50, 45, 41, 42, 35, 31, 26, 20, 15, 10];
  const step = 76;
  for (let i = 0; i < 12; i++) {
    const bx = x0 + 14 + i * step;
    const bh = heights[i];
    const c = i >= 9 ? RED : INK;
    rect(bx, baseY - bh, 42, bh, c);
  }
  // steep red falling line over the bar tops, with a down arrow at the end
  const tops: Array<[number, number]> = [];
  for (let i = 0; i < 12; i++) {
    tops.push([x0 + 14 + i * step + 21, baseY - heights[i] - 6]);
  }
  for (let i = 0; i + 1 < tops.length; i++) {
    line(tops[i][0], tops[i][1], tops[i + 1][0], tops[i + 1][1], RED);
    line(tops[i][0], tops[i][1] + 1, tops[i + 1][0], tops[i + 1][1] + 1, RED);
  }
  const last = tops[tops.length - 1];
  fillPoly(
    [
      [last[0] + 4, last[1] + 18],
      [last[0] - 10, last[1] + 4],
      [last[0] + 16, last[1] + 2],
    ],
    RED,
  );
  // "$50,000" label at the top right, above the last bars
  drawText('$50,000', x0 + w - textWidth('$50,000', 2) - 8, y0 + 2, 2, RED);
}

// Courthouse with a dome, columns and steps — Bolton's sentencing.
function drawCourthouse(px0: number, py0: number): void {
  rect(px0, py0, 96, 146, PANEL);
  outline(px0, py0, 96, 146, INK, 2);
  // flag pole + small flag above the dome
  rect(px0 + 47, py0 + 10, 2, 12, INK);
  rect(px0 + 49, py0 + 10, 16, 8, RED);
  // dome: filled circle, lower half covered back to panel colour
  circle(px0 + 48, py0 + 48, 20, INK);
  rect(px0 + 28, py0 + 48, 40, 20, PANEL);
  // drum + entablature
  rect(px0 + 34, py0 + 48, 28, 20, INK);
  rect(px0 + 36, py0 + 54, 4, 6, PAPER);
  rect(px0 + 56, py0 + 54, 4, 6, PAPER);
  rect(px0 + 20, py0 + 68, 56, 6, INK);
  // four columns
  for (let i = 0; i < 4; i++) rect(px0 + 22 + i * 14, py0 + 74, 5, 40, INK);
  // barred window between the columns, in red
  rect(px0 + 40, py0 + 82, 16, 10, RED);
  rect(px0 + 45, py0 + 82, 2, 10, INK);
  rect(px0 + 50, py0 + 82, 2, 10, INK);
  // steps
  rect(px0 + 18, py0 + 114, 60, 7, INK);
  rect(px0 + 12, py0 + 121, 72, 6, INK);
  rect(px0 + 8, py0 + 127, 80, 5, INK);
}

// Fighter jet diving toward the sea, with a splash and a rescue boat.
function drawJetSea(px0: number, py0: number): void {
  rect(px0, py0, 96, 146, PANEL);
  outline(px0, py0, 96, 146, INK, 2);
  // jet diving down-right: fuselage, nose, wings, tail
  fillPoly(
    [
      [px0 + 16, py0 + 26],
      [px0 + 52, py0 + 46],
      [px0 + 60, py0 + 52],
      [px0 + 22, py0 + 40],
    ],
    INK,
  );
  fillPoly(
    [
      [px0 + 30, py0 + 30],
      [px0 + 40, py0 + 44],
      [px0 + 34, py0 + 48],
      [px0 + 26, py0 + 36],
    ],
    INK,
  );
  fillPoly(
    [
      [px0 + 16, py0 + 26],
      [px0 + 10, py0 + 16],
      [px0 + 18, py0 + 22],
    ],
    RED,
  );
  // smoke trail behind the jet
  circle(px0 + 14, py0 + 30, 5, GRAY);
  circle(px0 + 10, py0 + 38, 7, LGRAY);
  circle(px0 + 8, py0 + 48, 6, GRAY);
  // splash where it hit the water
  fillPoly(starPoints(px0 + 66, py0 + 84, 13, 5, 8), PAPER);
  circle(px0 + 66, py0 + 84, 4, RED);
  // rescue boat hull + mast + red pennant
  fillPoly(
    [
      [px0 + 18, py0 + 100],
      [px0 + 52, py0 + 100],
      [px0 + 46, py0 + 112],
      [px0 + 24, py0 + 112],
    ],
    INK,
  );
  rect(px0 + 34, py0 + 84, 3, 16, INK);
  fillPoly(
    [
      [px0 + 37, py0 + 84],
      [px0 + 49, py0 + 88],
      [px0 + 37, py0 + 92],
    ],
    RED,
  );
  // two wave rows, zig-zag
  for (const wy of [py0 + 122, py0 + 136]) {
    for (let k = 0; k < 6; k++) {
      const xA = px0 + 8 + k * 14;
      const xB = xA + 7;
      const xC = xA + 14;
      line(xA, wy, xB, wy - 4, INK);
      line(xB, wy - 4, xC, wy, INK);
      line(xA, wy + 1, xB, wy - 3, INK);
      line(xB, wy - 3, xC, wy + 1, INK);
    }
  }
}

// Nuclear research centre: a cooling tower, steam, and a red blast burst.
function drawReactor(px0: number, py0: number): void {
  rect(px0, py0, 96, 146, PANEL);
  outline(px0, py0, 96, 146, INK, 2);
  // steam rising from the tower
  circle(px0 + 40, py0 + 16, 7, GRAY);
  circle(px0 + 52, py0 + 12, 9, LGRAY);
  circle(px0 + 62, py0 + 20, 7, GRAY);
  // cooling tower: narrow waist, wide top and base
  fillPoly(
    [
      [px0 + 26, py0 + 30],
      [px0 + 70, py0 + 30],
      [px0 + 62, py0 + 76],
      [px0 + 58, py0 + 116],
      [px0 + 38, py0 + 116],
      [px0 + 34, py0 + 76],
    ],
    INK,
  );
  // tower rim + base
  rect(px0 + 24, py0 + 28, 48, 5, INK);
  rect(px0 + 34, py0 + 116, 28, 6, INK);
  // atom symbol on the tower in paper colour
  circle(px0 + 48, py0 + 76, 12, PAPER);
  circle(px0 + 48, py0 + 76, 9, INK);
  circle(px0 + 48, py0 + 76, 3, PAPER);
  // red blast burst at the tower top
  fillPoly(starPoints(px0 + 76, py0 + 34, 12, 5, 8), RED);
  circle(px0 + 76, py0 + 34, 3, PAPER);
  // ground line + warning stripes
  rect(px0 + 10, py0 + 128, 76, 3, INK);
  for (let i = 0; i < 4; i++) rect(px0 + 14 + i * 18, py0 + 134, 9, 4, RED);
}

// Power plant retaken in Haiti: plant building, chimney, lightning bolt.
function drawPowerPlant(px0: number, py0: number): void {
  rect(px0, py0, 96, 146, PANEL);
  outline(px0, py0, 96, 146, INK, 2);
  // chimney with smoke
  rect(px0 + 62, py0 + 26, 12, 62, INK);
  rect(px0 + 60, py0 + 24, 16, 4, INK);
  circle(px0 + 68, py0 + 16, 6, GRAY);
  circle(px0 + 76, py0 + 10, 8, LGRAY);
  // plant building with windows
  rect(px0 + 14, py0 + 62, 52, 54, INK);
  rect(px0 + 20, py0 + 70, 8, 8, PAPER);
  rect(px0 + 34, py0 + 70, 8, 8, PAPER);
  rect(px0 + 48, py0 + 70, 8, 8, PAPER);
  rect(px0 + 20, py0 + 86, 8, 8, PAPER);
  rect(px0 + 34, py0 + 86, 8, 8, PAPER);
  rect(px0 + 48, py0 + 86, 8, 8, PAPER);
  // gold lightning bolt across the building
  fillPoly(
    [
      [px0 + 44, py0 + 66],
      [px0 + 32, py0 + 90],
      [px0 + 40, py0 + 90],
      [px0 + 32, py0 + 110],
      [px0 + 50, py0 + 84],
      [px0 + 42, py0 + 84],
    ],
    GOLD,
  );
  // small flag on the roof
  rect(px0 + 38, py0 + 46, 2, 16, INK);
  rect(px0 + 40, py0 + 46, 14, 9, RED);
  // ground line
  rect(px0 + 10, py0 + 122, 76, 3, INK);
  rect(px0 + 10, py0 + 130, 76, 2, INK);
}

// Two flags over a train — Kim ends his China visit.
function drawFlagsTrain(px0: number, py0: number): void {
  rect(px0, py0, 96, 146, PANEL);
  outline(px0, py0, 96, 146, INK, 2);
  // flag one: red with gold dots
  rect(px0 + 18, py0 + 20, 3, 66, INK);
  rect(px0 + 21, py0 + 20, 26, 15, RED);
  rect(px0 + 25, py0 + 24, 3, 3, GOLD);
  rect(px0 + 31, py0 + 24, 3, 3, GOLD);
  rect(px0 + 25, py0 + 29, 3, 3, GOLD);
  // flag two: dark with a pale disc
  rect(px0 + 60, py0 + 20, 3, 66, INK);
  rect(px0 + 63, py0 + 20, 24, 15, INK);
  circle(px0 + 75, py0 + 27, 4, PAPER);
  // train body + windows + wheels
  rect(px0 + 12, py0 + 92, 72, 4, INK);
  rect(px0 + 8, py0 + 96, 80, 22, INK);
  rect(px0 + 16, py0 + 102, 12, 8, PAPER);
  rect(px0 + 36, py0 + 102, 12, 8, PAPER);
  rect(px0 + 56, py0 + 102, 12, 8, PAPER);
  circle(px0 + 22, py0 + 122, 6, INK);
  circle(px0 + 74, py0 + 122, 6, INK);
  // rails
  rect(px0 + 6, py0 + 130, 84, 2, INK);
  rect(px0 + 6, py0 + 136, 84, 2, INK);
  // sun above the flags
  circle(px0 + 48, py0 + 52, 8, RED);
}

// Grenade with a burst, and a crowd of protesters below.
function drawGrenade(px0: number, py0: number): void {
  rect(px0, py0, 96, 146, PANEL);
  outline(px0, py0, 96, 146, INK, 2);
  // red blast burst behind the grenade
  fillPoly(starPoints(px0 + 48, py0 + 44, 26, 11, 8), RED);
  // grenade body + fuse + pin ring
  circle(px0 + 48, py0 + 52, 16, INK);
  rect(px0 + 42, py0 + 32, 12, 8, INK);
  rect(px0 + 46, py0 + 26, 4, 8, INK);
  circle(px0 + 56, py0 + 28, 6, INK);
  circle(px0 + 56, py0 + 28, 3, PANEL);
  line(px0 + 54, py0 + 30, px0 + 62, py0 + 20, INK);
  // ridges on the body
  rect(px0 + 34, py0 + 48, 28, 2, PAPER);
  rect(px0 + 34, py0 + 56, 28, 2, PAPER);
  // crowd: three heads and shoulders
  circle(px0 + 24, py0 + 100, 8, INK);
  circle(px0 + 48, py0 + 96, 9, INK);
  circle(px0 + 72, py0 + 100, 8, INK);
  fillPoly(
    [
      [px0 + 10, py0 + 132],
      [px0 + 38, py0 + 132],
      [px0 + 32, py0 + 110],
      [px0 + 16, py0 + 110],
    ],
    INK,
  );
  fillPoly(
    [
      [px0 + 34, py0 + 132],
      [px0 + 62, py0 + 132],
      [px0 + 57, py0 + 106],
      [px0 + 39, py0 + 106],
    ],
    INK,
  );
  fillPoly(
    [
      [px0 + 58, py0 + 132],
      [px0 + 86, py0 + 132],
      [px0 + 80, py0 + 110],
      [px0 + 64, py0 + 110],
    ],
    INK,
  );
  // raised arm with a placard
  rect(px0 + 78, py0 + 84, 3, 22, INK);
  rect(px0 + 70, py0 + 74, 20, 12, RED);
}

// ---------------------------------------------------------------------------
// Page layout (1024 x 1024)
// ---------------------------------------------------------------------------

function drawMasthead(): void {
  rect(24, 12, 976, 4, INK);
  drawTextCentered('THE WORLD IN ONE DAY', 512, 22, 5, INK);
  drawTextCentered('SATURDAY 5 DECEMBER 2026', 512, 74, 3, RED);
  rect(24, 108, 976, 3, INK);
}

function drawLead(): void {
  outline(24, 116, 976, 176, INK, 3);
  drawText('MARKETS • NEW YORK', 40, 128, 2, RED);
  drawText('BITCOIN BELOW $50,000', 40, 150, 4, INK);
  const deck = wrapText(
    'CRASHES ON ENCRYPTION-SECURITY FEARS, WALL STREET JOURNAL REPORTS',
    2,
    944,
  );
  deck.forEach((ln, i) => drawText(ln, 40, 194 + i * 18, 2, INK));
  drawLeadChart(40, 232, 944, 288);
}

type Story = {
  kicker: string;
  headline: string;
  deck: string;
  art: (x: number, y: number) => void;
};

const STORIES: Story[] = [
  {
    kicker: 'WASHINGTON',
    headline: 'BOLTON JAILED',
    deck: 'EX-TRUMP ADVISER GETS SIX MONTHS FOR CLASSIFIED MATERIAL',
    art: drawCourthouse,
  },
  {
    kicker: 'STRAIT OF HORMUZ',
    headline: 'US JET DOWN IN HORMUZ',
    deck: 'PILOT RESCUED BY DRONE BOAT AFTER CRASH IN THE STRAIT',
    art: drawJetSea,
  },
  {
    kicker: 'SAROV • RUSSIA',
    headline: 'FIVE DEAD AT SAROV',
    deck: 'BLAST AND FIRE AT NUCLEAR RESEARCH CENTRE KILL FIVE',
    art: drawReactor,
  },
  {
    kicker: 'PORT-AU-PRINCE',
    headline: 'HAITI FIGHTS BACK',
    deck: 'FORCES RETAKE POWER PLANT AND COAST GUARD HQ FROM GANGS',
    art: drawPowerPlant,
  },
  {
    kicker: 'BEIJING',
    headline: 'KIM ENDS CHINA VISIT',
    deck: 'XI PLEDGES CLOSER TIES AS KIM CONCLUDES STATE VISIT',
    art: drawFlagsTrain,
  },
  {
    kicker: 'BEIRUT • LEBANON',
    headline: 'GRENADES IN LEBANON',
    deck: 'GRENADE ATTACK INJURES SOLDIERS AMID HEZBOLLAH PROTESTS',
    art: drawGrenade,
  },
];

function drawGrid(): void {
  const colX = [24, 520];
  const rowY = [300, 470, 640];
  STORIES.forEach((s, i) => {
    const cx = colX[i % 2];
    const cy = rowY[Math.floor(i / 2)];
    outline(cx, cy, 480, 162, INK, 2);
    s.art(cx + 8, cy + 8);
    const tx = cx + 116;
    drawText(s.kicker, tx, cy + 10, 2, RED);
    const head = wrapText(s.headline, 3, 354);
    head.forEach((ln, j) => drawText(ln, tx, cy + 31 + j * 28, 3, INK));
    const dk = wrapText(s.deck, 2, 354);
    dk.forEach((ln, j) => drawText(ln, tx, cy + 98 + j * 18, 2, INK));
  });
}

function drawAlsoToday(): void {
  outline(24, 810, 976, 112, INK, 2);
  const text =
    "IN BRIEF: INDIA PASSES WOMEN'S + DELIMITATION BILLS • UN APPEALS $2.8BN FOR HORN OF AFRICA • GERMANY SUMMONS RUSSIAN ENVOY • GUKESH DRAWS GAME 9, SINDAROV LEADS • KING CHARLES UNVEILS AI PRINCIPLES • PAPUA TOLL RISES TO 62 • TESLA FSD IN CHINA • INDIA RAISES RATE 50BP TO 6%";
  const lines = wrapText(text, 2, 936);
  lines.forEach((ln, i) => {
    const y = 818 + i * 19;
    if (ln.startsWith('IN BRIEF:')) {
      const pre = 'IN BRIEF:';
      drawText(pre, 44, y, 2, RED);
      drawText(ln.slice(pre.length), 44 + textWidth(pre, 2) + 16, y, 2, INK);
    } else {
      drawText(ln, 44, y, 2, INK);
    }
  });
}

function drawNumbers(): void {
  outline(24, 930, 976, 86, INK, 2);
  drawTextCentered('THE DAY IN NUMBERS - SATURDAY 5 DECEMBER 2026', 512, 934, 2, RED);
  drawTextCentered('$50,000  •  6 MONTHS  •  5 DEAD', 512, 954, 3, INK);
  drawTextCentered('62 DEAD  •  $2.8BN  •  33%', 512, 982, 3, INK);
}

// ---------------------------------------------------------------------------
// PNG encoder: my own CRC32 + node:zlib deflate + IHDR / IDAT / IEND chunks.
// ---------------------------------------------------------------------------

const CRC_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table.push(c >>> 0);
  }
  return table;
})();

function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, 'ascii'), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0; // filter: none
    buf.copy(raw, y * (1 + W * 4) + 1, y * W * 4, (y + 1) * W * 4);
  }
  const idat = deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

drawMasthead();
drawLead();
drawGrid();
drawAlsoToday();
drawNumbers();

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, 'entry.png');
writeFileSync(outPath, encodePNG());
