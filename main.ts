// THE WORLD IN ONE DAY — Saturday 5 December 2026
// A one-page newspaper drawn entirely from code: Node 22 stdlib only.
// Fresh implementation: 5x7 numeric bitmap font, RGB canvas, zlib deflate,
// PNG encoder with a CRC table built at runtime. Deterministic output.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 1024;
const H = 1024;

// ---------- palette ----------
type RGB = [number, number, number];
const PAPER: RGB = [250, 248, 240];
const INK: RGB = [18, 18, 18];
const RED: RGB = [178, 34, 28];
const BLUE: RGB = [31, 68, 120];
const GREY: RGB = [110, 108, 100];
const LIGHT: RGB = [232, 228, 216];
const GOLD: RGB = [176, 132, 40];
const GREEN: RGB = [46, 110, 62];

// ---------- PNG encoder: CRC table computed at runtime ----------
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function u32be(v: number): Uint8Array {
  const b = new Uint8Array(4);
  b[0] = (v >>> 24) & 0xff; b[1] = (v >>> 16) & 0xff; b[2] = (v >>> 8) & 0xff; b[3] = v & 0xff;
  return b;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  out.set(u32be(data.length), 0);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  const crcIn = new Uint8Array(4 + data.length);
  crcIn.set(new TextEncoder().encode(type), 0);
  crcIn.set(data, 4);
  out.set(u32be(crc32(crcIn)), 8 + data.length);
  return out;
}

function encodePng(rgb: Uint8Array, w: number, h: number): Uint8Array {
  const ihdr = new Uint8Array(13);
  ihdr.set(u32be(w), 0); ihdr.set(u32be(h), 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  // Filter 0 (None) on every scanline; deflate level 9 squeezes the flat paper.
  const raw = new Uint8Array(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0;
    raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (1 + w * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', new Uint8Array(idat)),
    chunk('IEND', new Uint8Array(0)),
  ];
  const total = parts.reduce((s, p) => s + p.length, 0);
  const png = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { png.set(p, off); off += p.length; }
  return png;
}

// ---------- RGB canvas ----------
const canvas = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  canvas[i * 3] = PAPER[0]; canvas[i * 3 + 1] = PAPER[1]; canvas[i * 3 + 2] = PAPER[2];
}

function dot(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  canvas[i] = c[0]; canvas[i + 1] = c[1]; canvas[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    let i = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      canvas[i] = c[0]; canvas[i + 1] = c[1]; canvas[i + 2] = c[2]; i += 3;
    }
  }
}

function hRule(x: number, y: number, w: number, t: number, c: RGB): void {
  fillRect(x, y, w, t, c);
}

function vRule(x: number, y: number, h: number, t: number, c: RGB): void {
  fillRect(x, y, t, h, c);
}

function frame(x: number, y: number, w: number, h: number, t: number, c: RGB): void {
  hRule(x, y, w, t, c); hRule(x, y + h - t, w, t, c);
  vRule(x, y, h, t, c); vRule(x + w - t, y, h, t, c);
}

// Bresenham line
function segment(x0: number, y0: number, x1: number, y1: number, c: RGB, t = 1): void {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) dot(x + a, y + b, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

function disc(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -half; x <= half; x++) dot(cx + x, cy + y, c);
  }
}

function ring(cx: number, cy: number, r: number, c: RGB, t = 2): void {
  for (let a = 0; a < 360; a += 1) {
    const rad = (a * Math.PI) / 180;
    for (let k = 0; k < t; k++) dot(Math.round(cx + (r + k) * Math.cos(rad)), Math.round(cy + (r + k) * Math.sin(rad)), c);
  }
}

// ---------- 5x7 bitmap font ----------
// Each glyph is 7 rows; each row is a 5-bit number, bit 4 = leftmost column.
// All text is rendered uppercase, which suits a newspaper's voice.
type Glyph = [number, number, number, number, number, number, number];
const EMPTY: Glyph = [0, 0, 0, 0, 0, 0, 0];

const FONT: Record<string, Glyph> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14],
  '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31],
  '3': [31, 2, 4, 2, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14],
  '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 2, 12],
};

const PUNCT: Record<string, Glyph> = {
  ' ': EMPTY,
  '.': [0, 0, 0, 0, 0, 12, 12],
  ',': [0, 0, 0, 0, 12, 4, 8],
  ':': [0, 12, 12, 0, 12, 12, 0],
  ';': [0, 12, 12, 0, 12, 4, 8],
  '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 6, 4, 0, 4],
  "'": [4, 4, 8, 0, 0, 0, 0],
  '-': [0, 0, 0, 31, 0, 0, 0],
  '$': [4, 15, 20, 14, 5, 30, 4],
  '%': [24, 25, 2, 4, 8, 19, 3],
  '/': [1, 1, 2, 4, 8, 16, 16],
  '(': [2, 4, 8, 8, 8, 4, 2],
  ')': [8, 4, 2, 2, 2, 4, 8],
  '&': [12, 18, 20, 8, 21, 18, 13],
  '+': [0, 4, 4, 31, 4, 4, 0],
  '=': [0, 0, 31, 0, 31, 0, 0],
  '*': [0, 4, 21, 14, 21, 4, 0],
  '"': [10, 10, 10, 0, 0, 0, 0],
  '#': [10, 10, 31, 10, 31, 10, 10],
  '@': [14, 17, 23, 21, 23, 16, 14],
  _: [0, 0, 0, 0, 0, 0, 31],
};

function glyphFor(ch: string): Glyph {
  const up = ch.toUpperCase();
  return FONT[up] ?? PUNCT[ch] ?? PUNCT[up] ?? EMPTY;
}

// Advance per character at a given scale: 5 glyph columns + 1 gap, times scale.
function textWidth(s: string, scale: number): number {
  return s.length === 0 ? 0 : s.length * 6 * scale - scale;
}

function drawGlyph(ch: string, x: number, y: number, scale: number, c: RGB): void {
  const g = glyphFor(ch);
  for (let row = 0; row < 7; row++) {
    const bits = g[row]!;
    for (let col = 0; col < 5; col++) {
      if ((bits >> (4 - col)) & 1) fillRect(x + col * scale, y + row * scale, scale, scale, c);
    }
  }
}

function drawText(s: string, x: number, y: number, scale: number, c: RGB): number {
  let cx = x;
  for (const ch of s) {
    drawGlyph(ch, cx, y, scale, c);
    cx += 6 * scale;
  }
  return cx;
}

function drawCentred(s: string, cx: number, y: number, scale: number, c: RGB): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}

// Greedy word wrap; returns the lines actually drawn.
function drawWrapped(s: string, x: number, y: number, maxW: number, scale: number, c: RGB, maxLines: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur === '' ? w : cur + ' ' + w;
    if (textWidth(trial, scale) <= maxW || cur === '') cur = trial;
    else { lines.push(cur); cur = w; }
  }
  if (cur !== '') lines.push(cur);
  const shown = lines.slice(0, maxLines);
  shown.forEach((ln, i) => drawText(ln, x, y + i * 9 * scale, scale, c));
  return shown;
}

function wrapLines(s: string, maxW: number, scale: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur === '' ? w : cur + ' ' + w;
    if (textWidth(trial, scale) <= maxW || cur === '') cur = trial;
    else { lines.push(cur); cur = w; }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// ---------- small drawn illustrations (one per story) ----------
// Each paints inside a box (x, y, w, h) with simple geometry.

function artChart(x: number, y: number, w: number, h: number): void {
  // Bitcoin: a price line that climbs, then plunges below a dashed floor.
  fillRect(x, y, w, h, [255, 255, 255]);
  frame(x, y, w, h, 2, INK);
  const floorY = y + Math.floor(h * 0.62);
  for (let px = x + 6; px < x + w - 6; px += 8) hRule(px, floorY, 4, 2, RED);
  drawText('$50K', x + 8, floorY + 6, 1, RED);
  const pts: Array<[number, number]> = [
    [0.06, 0.72], [0.2, 0.55], [0.34, 0.6], [0.48, 0.3], [0.6, 0.38], [0.7, 0.22], [0.8, 0.55], [0.9, 0.92],
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    const [fx0, fy0] = pts[i]!;
    const [fx1, fy1] = pts[i + 1]!;
    segment(Math.round(x + fx0 * w), Math.round(y + fy0 * h), Math.round(x + fx1 * w), Math.round(y + fy1 * h), i >= 5 ? RED : BLUE, 3);
  }
  const last = pts[pts.length - 1]!;
  disc(Math.round(x + last[0] * w), Math.round(y + last[1] * h), 5, RED);
  disc(Math.round(x + 0.7 * w), Math.round(y + 0.22 * h), 4, BLUE);
}

function artBars(x: number, y: number, w: number, h: number): void {
  // Bolton: prison bars spanning the full box, with a six-month count.
  fillRect(x, y, w, h, [255, 255, 255]);
  frame(x, y, w, h, 2, INK);
  for (let i = 0; i < 9; i++) vRule(x + 12 + i * 30, y + 10, h - 20, 7, INK);
  hRule(x + 8, y + 10, w - 16, 6, INK);
  hRule(x + 8, y + h - 16, w - 16, 6, INK);
  fillRect(x + w - 66, y + h - 46, 60, 22, [255, 255, 255]);
  drawText('6 MO', x + w - 58, y + h - 42, 2, RED);
}

function artJet(x: number, y: number, w: number, h: number): void {
  // US jet over the Strait of Hormuz: sea, sky, a diving jet, a rescue boat.
  fillRect(x, y, w, h, [214, 232, 240]);
  frame(x, y, w, h, 2, INK);
  fillRect(x + 2, y + Math.floor(h * 0.62), w - 4, h - Math.floor(h * 0.62) - 2, [64, 110, 150]);
  for (let i = 0; i < 5; i++) segment(x + 10 + i * 34, y + h - 16 - i * 2, x + 30 + i * 34, y + h - 16 - i * 2, [255, 255, 255], 2);
  // Jet diving nose-down.
  segment(x + 36, y + 16, x + 108, y + 62, INK, 5);
  segment(x + 66, y + 32, x + 40, y + 54, INK, 4);
  segment(x + 80, y + 44, x + 104, y + 32, INK, 4);
  segment(x + 108, y + 62, x + 96, y + 80, RED, 4);
  // Rescue drone boat.
  fillRect(x + w - 78, y + h - 30, 62, 12, GOLD);
  vRule(x + w - 48, y + h - 46, 16, 4, INK);
  disc(x + w - 46, y + h - 48, 4, RED);
}

function artAtom(x: number, y: number, w: number, h: number): void {
  // Sarov: an atom ringed by flame tongues.
  fillRect(x, y, w, h, [255, 255, 255]);
  frame(x, y, w, h, 2, INK);
  const cx = x + Math.floor(w / 2), cy = y + Math.floor(h / 2) - 4;
  ring(cx, cy, 32, BLUE, 3);
  segment(cx - 42, cy + 14, cx + 42, cy - 14, BLUE, 3);
  segment(cx - 42, cy - 14, cx + 42, cy + 14, BLUE, 3);
  disc(cx, cy, 9, RED);
  // Flame tongues at the base.
  segment(cx - 34, y + h - 8, cx - 24, y + h - 38, GOLD, 5);
  segment(cx - 4, y + h - 8, cx, y + h - 46, RED, 5);
  segment(cx + 24, y + h - 8, cx + 32, y + h - 36, GOLD, 5);
}

function artPlant(x: number, y: number, w: number, h: number): void {
  // Haiti: a power plant retaken — cooling tower, pylon, sun.
  fillRect(x, y, w, h, [214, 232, 240]);
  frame(x, y, w, h, 2, INK);
  disc(x + w - 30, y + 24, 13, GOLD);
  // Cooling tower: slanted sides, flat top and base.
  segment(x + 34, y + h - 12, x + 44, y + 26, INK, 4);
  segment(x + 82, y + h - 12, x + 72, y + 26, INK, 4);
  hRule(x + 44, y + 26, 28, 4, INK);
  hRule(x + 34, y + h - 12, 48, 4, INK);
  hRule(x + 44, y + 44, 28, 3, INK);
  // Pylon.
  segment(x + 110, y + h - 10, x + 110, y + 26, INK, 4);
  segment(x + 92, y + 32, x + 128, y + 32, INK, 4);
  segment(x + 92, y + 32, x + 110, y + 54, INK, 3);
  segment(x + 128, y + 32, x + 110, y + 54, INK, 3);
  segment(x + 110, y + 54, x + 110, y + h - 10, INK, 4);
  hRule(x + 8, y + h - 10, w - 16, 5, GREEN);
}

function artFlags(x: number, y: number, w: number, h: number): void {
  // Kim ends China visit: two flags side by side, handshake arc below.
  fillRect(x, y, w, h, [255, 255, 255]);
  frame(x, y, w, h, 2, INK);
  // Flag poles.
  vRule(x + 30, y + 12, h - 34, 4, INK);
  vRule(x + w - 34, y + 12, h - 34, 4, INK);
  // Left flag: red field, gold star.
  fillRect(x + 34, y + 12, 56, 34, RED);
  disc(x + 56, y + 29, 7, GOLD);
  // Right flag: red field, gold stars.
  fillRect(x + w - 90, y + 12, 56, 34, RED);
  for (const [sx, sy] of [[-16, -7], [2, -9], [14, 0], [-2, 7]] as Array<[number, number]>) {
    disc(x + w - 68 + sx, y + 26 + sy, 3, GOLD);
  }
  // Handshake arc.
  segment(x + 36, y + h - 28, x + Math.floor(w / 2), y + h - 50, BLUE, 4);
  segment(x + Math.floor(w / 2), y + h - 50, x + w - 36, y + h - 28, BLUE, 4);
  disc(x + Math.floor(w / 2), y + h - 50, 5, BLUE);
}

function artBlast(x: number, y: number, w: number, h: number): void {
  // Lebanon: grenade burst — star spokes and smoke.
  fillRect(x, y, w, h, [255, 255, 255]);
  frame(x, y, w, h, 2, INK);
  const cx = x + Math.floor(w / 2), cy = y + Math.floor(h / 2) - 8;
  for (let a = 0; a < 12; a++) {
    const rad = (a * 30 * Math.PI) / 180;
    const len = a % 2 === 0 ? 44 : 30;
    segment(cx, cy, Math.round(cx + len * Math.cos(rad)), Math.round(cy + len * Math.sin(rad)), a % 3 === 0 ? RED : GOLD, 4);
  }
  disc(cx, cy, 11, INK);
  disc(cx - 34, cy + 30, 9, GREY);
  disc(cx + 32, cy + 32, 8, GREY);
  disc(cx + 2, cy + 34, 7, GREY);
}

// ---------- story cell ----------
// A cell: kicker, headline (up to 3 lines), deck (up to 3 lines), picture box.
function storyCell(x: number, y: number, w: number, h: number, kicker: string, headline: string, deck: string, art: (x: number, y: number, w: number, h: number) => void): void {
  drawText(kicker, x, y, 1, RED);
  hRule(x, y + 12, w, 2, RED);
  const headLines = wrapLines(headline, w, 2);
  const shown = headLines.slice(0, 3);
  shown.forEach((ln, i) => drawText(ln, x, y + 20 + i * 20, 2, INK));
  const textH = 20 + shown.length * 20;
  const picH = 96;
  const deckY = y + textH + 8;
  const deckLines = wrapLines(deck, w, 1);
  const deckAvail = h - (deckY - y) - picH - 10;
  const maxDeck = Math.max(1, Math.floor(deckAvail / 10));
  deckLines.slice(0, maxDeck).forEach((ln, i) => drawText(ln, x, deckY + i * 10, 1, INK));
  art(x, y + h - picH, w, picH);
}

// ---------- masthead ----------
hRule(36, 14, 952, 3, INK);
drawCentred('THE WORLD IN ONE DAY', 512, 26, 6, INK);
drawCentred('SATURDAY 5 DECEMBER 2026', 512, 78, 3, RED);
drawCentred("VOL. 339 - PRICE: ONE DAY'S NEWS - PRINTED ENTIRELY FROM CODE", 512, 112, 1, GREY);
hRule(36, 128, 952, 3, INK);
hRule(36, 134, 952, 1, INK);

// ---------- lead story: Bitcoin ----------
drawText('MARKETS - LEAD STORY', 36, 148, 1, RED);
hRule(36, 160, 604, 2, RED);
drawText('BITCOIN BELOW $50,000', 36, 168, 4, INK);
drawText('CRYPTO CRASHES ON ENCRYPTION-SECURITY FEARS', 36, 204, 2, INK);
drawWrapped(
  'Bitcoin tumbles below $50,000 for the first time in months as Wall Street frets over encryption security, wiping billions from the crypto market in a single session.',
  36, 232, 600, 1, INK, 4,
);
drawText('SOURCE: THE WALL STREET JOURNAL', 36, 272, 1, GREY);
drawText('THE SELLOFF SPREADS TO MINERS AND EXCHANGES AS', 36, 296, 1, INK);
drawText('TRADERS ASK WHETHER THE ENCRYPTION SCARE IS REAL.', 36, 308, 1, INK);
artChart(660, 148, 328, 210);

hRule(36, 384, 952, 3, INK);
hRule(36, 390, 952, 1, INK);

// ---------- story grid: two rows of three ----------
const COLS = [36, 359, 682];
const COLW = 306;
const ROWS = [400, 628];
const ROWH = 216;

storyCell(COLS[0]!, ROWS[0]!, COLW, ROWH, 'WASHINGTON', 'BOLTON JAILED',
  'Former national security adviser John Bolton is sentenced to six months in prison for mishandling classified material, the BBC reports.', artBars);
storyCell(COLS[1]!, ROWS[0]!, COLW, ROWH, 'THE GULF', 'US JET DOWN IN HORMUZ',
  'A US fighter jet crashes into the Strait of Hormuz. The pilot is rescued by an uncrewed drone boat in a dramatic sea recovery.', artJet);
storyCell(COLS[2]!, ROWS[0]!, COLW, ROWH, 'RUSSIA', 'FIVE DEAD AT RUSSIAN NUCLEAR SITE',
  'An explosion and fire at the Sarov nuclear research centre in Russia kills five people and injures others at the secretive site.', artAtom);
storyCell(COLS[0]!, ROWS[1]!, COLW, ROWH, 'HAITI', 'HAITI FIGHTS BACK',
  'Haitian forces retake a power plant and the Coast Guard headquarters from gangs near Port-au-Prince, the Associated Press reports.', artPlant);
storyCell(COLS[1]!, ROWS[1]!, COLW, ROWH, 'BEIJING', 'KIM ENDS CHINA VISIT',
  'Kim Jong Un concludes a state visit to China, where President Xi Jinping pledges closer ties between Beijing and Pyongyang.', artFlags);
storyCell(COLS[2]!, ROWS[1]!, COLW, ROWH, 'BEIRUT', 'GRENADES IN LEBANON',
  'A grenade attack injures Lebanese soldiers as protests over Hezbollah disarmament turn violent in Beirut.', artBlast);

for (const ry of ROWS) {
  vRule(350, ry, ROWH, 1, LIGHT);
  vRule(673, ry, ROWH, 1, LIGHT);
}

// ---------- IN BRIEF ----------
hRule(36, 856, 952, 3, INK);
drawText('IN BRIEF', 36, 864, 2, INK);
hRule(140, 872, 848, 2, RED);
const BRIEFS: Array<[string, string]> = [
  ["INDIA PASSES WOMEN'S RESERVATION + DELIMITATION BILLS", ''],
  ['UN APPEALS $2.8BN FOR HORN OF AFRICA HUNGER', ''],
  ['GERMANY SUMMONS RUSSIAN AMBASSADOR OVER KYIV DRONE STRIKE', ''],
  ['GUKESH DRAWS GAME 9; SINDAROV LEADS WORLD CHESS FINAL', ''],
  ['KING CHARLES + TECH LEADERS UNVEIL AI-RISK PRINCIPLES', ''],
  ['PAPUA UNREST DEATH TOLL RISES TO 62', ''],
  ['TESLA FSD LAUNCHES IN CHINA', ''],
  ["INDIA'S CENTRAL BANK RAISES KEY RATE 50BP TO 6%", ''],
];
BRIEFS.forEach(([item], i) => {
  const col = i < 4 ? 0 : 1;
  const row = i % 4;
  const bx = 36 + col * 476;
  const by = 890 + row * 14;
  fillRect(bx, by + 1, 6, 6, RED);
  drawText(item, bx + 12, by, 1, INK);
});

// ---------- THE DAY IN NUMBERS ----------
drawText('THE DAY IN NUMBERS', 36, 943, 1, RED);
fillRect(36, 952, 952, 56, INK);
const NUMBERS: Array<[string, string]> = [
  ['$50,000', 'BITCOIN LOW'],
  ['6 MONTHS', 'BOLTON SENTENCE'],
  ['5 DEAD / 62 DEAD', 'LIVES LOST TODAY'],
  ['$2.8BN', 'UN HORN APPEAL'],
  ['33%', 'ONE IN THREE'],
];
NUMBERS.forEach(([value, label], i) => {
  const cx = 36 + i * 190 + 95;
  drawCentred(value, cx, 962, 2, [250, 248, 240]);
  drawCentred(label, cx, 988, 1, [190, 186, 176]);
});

// ---------- footer ----------
drawCentred('ALL STORIES FROM SATURDAY 5 DECEMBER 2026 - THE WORLD IN ONE DAY', 512, 1016, 1, GREY);

// ---------- main ----------
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePng(canvas, W, H);
writeFileSync(join(outDir, 'entry.png'), png);
console.log(`wrote ${join(outDir, 'entry.png')} (${png.length} bytes, ${W}x${H})`);
