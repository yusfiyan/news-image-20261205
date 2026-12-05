// THE WORLD IN ONE DAY — dense front page, Saturday 5 December 2026.
// 28 dated stories (1 lead + 27 briefs) drawn entirely from code: a compact
// 5x7 bitmap font, a small canvas, and a hand-rolled PNG encoder.
// Node 22 stdlib only. No network, no randomness, no Date calls: two runs
// produce byte-identical output.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------------------------------------------------------------- font ----
// 5x7 bitmap glyphs, each row a 5-bit number (bit 4 = leftmost pixel).
// Only the characters this page needs: A-Z, 0-9 and a little punctuation.
const FONT: Record<string, number[]> = {
  A: [0b01110, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  B: [0b11110, 0b10001, 0b10001, 0b11110, 0b10001, 0b10001, 0b11110],
  C: [0b01110, 0b10001, 0b10000, 0b10000, 0b10000, 0b10001, 0b01110],
  D: [0b11110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b11110],
  E: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b11111],
  F: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b10000],
  G: [0b01110, 0b10001, 0b10000, 0b10111, 0b10001, 0b10001, 0b01111],
  H: [0b10001, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  I: [0b01110, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
  J: [0b00111, 0b00010, 0b00010, 0b00010, 0b00010, 0b10010, 0b01100],
  K: [0b10001, 0b10010, 0b10100, 0b11000, 0b10100, 0b10010, 0b10001],
  L: [0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b11111],
  M: [0b10001, 0b11011, 0b10101, 0b10101, 0b10001, 0b10001, 0b10001],
  N: [0b10001, 0b11001, 0b10101, 0b10011, 0b10001, 0b10001, 0b10001],
  O: [0b01110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  P: [0b11110, 0b10001, 0b10001, 0b11110, 0b10000, 0b10000, 0b10000],
  Q: [0b01110, 0b10001, 0b10001, 0b10001, 0b10101, 0b10010, 0b01101],
  R: [0b11110, 0b10001, 0b10001, 0b11110, 0b10100, 0b10010, 0b10001],
  S: [0b01111, 0b10000, 0b10000, 0b01110, 0b00001, 0b00001, 0b11110],
  T: [0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100],
  U: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  V: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01010, 0b00100],
  W: [0b10001, 0b10001, 0b10001, 0b10101, 0b10101, 0b10101, 0b01010],
  X: [0b10001, 0b10001, 0b01010, 0b00100, 0b01010, 0b10001, 0b10001],
  Y: [0b10001, 0b10001, 0b01010, 0b00100, 0b00100, 0b00100, 0b00100],
  Z: [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b10000, 0b11111],
  '0': [0b01110, 0b10001, 0b10011, 0b10101, 0b11001, 0b10001, 0b01110],
  '1': [0b00100, 0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
  '2': [0b01110, 0b10001, 0b00001, 0b00110, 0b01000, 0b10000, 0b11111],
  '3': [0b11111, 0b00010, 0b00100, 0b00010, 0b00001, 0b10001, 0b01110],
  '4': [0b00010, 0b00110, 0b01010, 0b10010, 0b11111, 0b00010, 0b00010],
  '5': [0b11111, 0b10000, 0b11110, 0b00001, 0b00001, 0b10001, 0b01110],
  '6': [0b00110, 0b01000, 0b10000, 0b11110, 0b10001, 0b10001, 0b01110],
  '7': [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b01000, 0b01000],
  '8': [0b01110, 0b10001, 0b10001, 0b01110, 0b10001, 0b10001, 0b01110],
  '9': [0b01110, 0b10001, 0b10001, 0b01111, 0b00001, 0b00010, 0b01100],
  ' ': [0, 0, 0, 0, 0, 0, 0],
  '.': [0, 0, 0, 0, 0, 0b01100, 0b01100],
  ',': [0, 0, 0, 0, 0b01100, 0b00100, 0b01000],
  ':': [0, 0b01100, 0b01100, 0, 0b01100, 0b01100, 0],
  ';': [0, 0b01100, 0b01100, 0, 0b01100, 0b00100, 0b01000],
  "'": [0b00100, 0b00100, 0b01000, 0, 0, 0, 0],
  '-': [0, 0, 0, 0b01110, 0, 0, 0],
  $: [0b00100, 0b01111, 0b10100, 0b01110, 0b00101, 0b11110, 0b00100],
  '%': [0b11001, 0b11010, 0b00010, 0b00100, 0b01000, 0b01011, 0b10011],
  '/': [0b00001, 0b00010, 0b00010, 0b00100, 0b01000, 0b01000, 0b10000],
  '(': [0b00010, 0b00100, 0b01000, 0b01000, 0b01000, 0b00100, 0b00010],
  ')': [0b01000, 0b00100, 0b00010, 0b00010, 0b00010, 0b00100, 0b01000],
  '!': [0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0, 0b00100],
  '?': [0b01110, 0b10001, 0b00001, 0b00010, 0b00100, 0, 0b00100],
  '&': [0b01100, 0b10010, 0b10100, 0b01000, 0b10101, 0b10010, 0b01101],
  '+': [0, 0b00100, 0b00100, 0b11111, 0b00100, 0b00100, 0],
  '=': [0, 0, 0b11111, 0, 0b11111, 0, 0],
  '·': [0, 0, 0b01100, 0b01100, 0, 0, 0],
};

// -------------------------------------------------------------- canvas ----
const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3).fill(255); // RGB, paper white
const BLACK: [number, number, number] = [18, 18, 18];
const RED: [number, number, number] = [178, 24, 24];
const GREY: [number, number, number] = [110, 110, 110];
const LIGHT: [number, number, number] = [232, 232, 232];

function set(x: number, y: number, c: [number, number, number]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: [number, number, number]): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, c);
}
function hline(x: number, y: number, w: number, c: [number, number, number], t = 1): void {
  rect(x, y, w, t, c);
}
function vline(x: number, y: number, h: number, c: [number, number, number], t = 1): void {
  rect(x, y, t, h, c);
}
// Bresenham line, used for the lead chart.
function line(x0: number, y0: number, x1: number, y1: number, c: [number, number, number], t = 2): void {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    rect(x - ((t / 2) | 0), y - ((t / 2) | 0), t, t, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

const CHAR_W = 6; // 5 px glyph + 1 px gap
function textWidth(s: string, scale: number): number {
  return s.length * CHAR_W * scale - scale;
}
function drawText(s: string, x: number, y: number, scale: number, c: [number, number, number]): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] ?? FONT['?']!;
    for (let r = 0; r < 7; r++) {
      const row = g[r]!;
      for (let col = 0; col < 5; col++) {
        if (row & (1 << (4 - col))) rect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += CHAR_W * scale;
  }
}
function drawCentered(s: string, y: number, scale: number, c: [number, number, number]): void {
  drawText(s, ((W - textWidth(s, scale)) / 2) | 0, y, scale, c);
}
// Greedy word wrap to maxWidth px; returns lines (never more than maxLines).
function wrap(s: string, scale: number, maxWidth: number, maxLines: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur ? cur + ' ' + w : w;
    if (textWidth(trial, scale) <= maxWidth || !cur) cur = trial;
    else { lines.push(cur); cur = w; if (lines.length === maxLines) return lines; }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}

// ---------------------------------------------------------- PNG encoder ----
// CRC-32 table built at runtime (no literal 256-entry table).
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  // Filter 0 (None) on every scanline: simple and fully deterministic.
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// --------------------------------------------------------------- stories ----
interface Brief { head: string; deck: string; }
const BRIEFS: Brief[] = [
  { head: 'BOLTON JAILED', deck: 'Ex-Trump adviser John Bolton gets six months for mishandling classified material.' },
  { head: 'US JET DOWN IN HORMUZ', deck: 'US fighter jet crashes in the Strait of Hormuz; pilot rescued by drone boat.' },
  { head: 'FIVE DEAD AT SAROV', deck: "Blast and fire at Russia's Sarov nuclear research centre kill five." },
  { head: 'HAITI FIGHTS BACK', deck: 'Forces retake power plant and Coast Guard HQ from gangs near Port-au-Prince.' },
  { head: 'KIM ENDS CHINA VISIT', deck: 'Kim Jong Un concludes state visit; Xi pledges closer ties.' },
  { head: 'GRENADES IN LEBANON', deck: 'Grenade attack injures Lebanese soldiers amid Hezbollah protests.' },
  { head: "INDIA PASSES WOMEN'S QUOTA", deck: "Parliament approves 33% women's reservation and delimitation bills." },
  { head: 'UN APPEALS $2.8BN', deck: 'UN seeks $2.8 billion to fight hunger and famine risk in the Horn of Africa.' },
  { head: 'GERMANY SUMMONS ENVOY', deck: "Berlin summons Russia's ambassador after drone strike damages its Kyiv embassy." },
  { head: 'GUKESH DRAWS GAME 9', deck: 'Sindarov keeps the lead in the World Chess Championship final.' },
  { head: 'KING CHARLES ON AI', deck: 'King Charles III and tech leaders unveil principles on AI risks.' },
  { head: 'PAPUA TOLL 62', deck: 'Death toll in Papua unrest rises to 62 after independence anniversary.' },
  { head: 'TESLA FSD IN CHINA', deck: "Tesla's Full Self-Driving launches in China as Level 2 driver assistance." },
  { head: 'INDIA HIKES RATE', deck: "India's central bank raises its key rate 50bp to 6%." },
  { head: 'IRAN OPEN TO TALKS', deck: 'Iranian president says Iran is ready for dialogue with the US.' },
  { head: 'OKINAWA RULES', deck: 'US military sets new off-base rules after the Okinawa murder case.' },
  { head: 'ABBY CHOI VERDICT', deck: "Hong Kong court convicts ex-husband and in-laws in influencer's murder; life sentences." },
  { head: 'GONZALEZ RETURNS', deck: 'Exiled opposition leader Edmundo Gonzalez returns to Venezuela.' },
  { head: 'US ARRESTS RUSSIAN REPORTER', deck: 'US arrests Russian state TV correspondent on immigration and sanctions charges.' },
  { head: 'NOBEL CHAIR OUSTED', deck: "Norway ousts Nobel Peace Committee head in a first in the prize's 125-year history." },
  { head: 'ESTONIA SHUTS BORDER', deck: 'Estonia closes road and pedestrian crossings with Russia for six months.' },
  { head: 'GAZA PEACEKEEPERS', deck: 'Israel approves a pilot deployment of foreign peacekeepers to Gaza.' },
  { head: 'DUTERTE TRIAL BEGINS', deck: "Rodrigo Duterte's ICC trial opens over the 'war on drugs'." },
  { head: 'TRUMP PARDONS HOLIDAY', deck: 'Trump grants a posthumous pardon to jazz singer Billie Holiday.' },
  { head: 'POPE REMOVES PATRIARCHS', deck: 'Pope Leo XIV approves the removal of two Eastern Rite patriarchs.' },
  { head: 'NVIDIA MISSES DEADLINE', deck: 'Nvidia misses its quarterly report deadline over internal financial controls.' },
  { head: 'FORT HOOD EXECUTION', deck: "US Army reschedules the Fort Hood shooter's execution for 5 December." },
];

// -------------------------------------------------------------- masthead ----
const M = 24; // page margin
rect(8, 8, W - 16, H - 16, [255, 255, 255]);
rect(8, 8, W - 16, 2, BLACK); rect(8, H - 10, W - 16, 2, BLACK);
rect(8, 8, 2, H - 16, BLACK); rect(W - 10, 8, 2, H - 16, BLACK);

drawCentered('THE WORLD IN ONE DAY', 26, 5, BLACK);
hline(M, 72, W - 2 * M, BLACK, 2);
// Red date bar.
rect(M, 80, W - 2 * M, 32, RED);
drawCentered('SATURDAY 5 DECEMBER 2026', 88, 2, [255, 255, 255]);
drawText('NO. 339', M + 2, 90, 1, [255, 255, 255]);
drawText('DAILY EDITION', W - M - 2 - textWidth('DAILY EDITION', 1), 90, 1, [255, 255, 255]);

// ------------------------------------------------------------------ lead ----
// Kicker + headline, chart on the right.
drawText('LEAD STORY', M, 128, 1, RED);
drawText('BITCOIN BELOW $50,000', M, 146, 4, BLACK);
const leadDeck = wrap(
  "The world's biggest cryptocurrency slides under the milestone as encryption-security fears rattle traders and the sell-off spreads to rival coins.",
  2, 620, 3,
);
leadDeck.forEach((ln, i) => drawText(ln, M, 188 + i * 17, 2, BLACK));
drawText('REPORT: WALL STREET JOURNAL', M, 188 + leadDeck.length * 17 + 6, 1, GREY);

// Crashing-chart illustration, right of the lead.
const CX = 700, CY = 126, CW = 300, CH = 116;
rect(CX, CY, CW, CH, [255, 255, 255]);
rect(CX, CY, CW, 1, BLACK); rect(CX, CY + CH - 1, CW, 1, BLACK);
rect(CX, CY, 1, CH, BLACK); rect(CX + CW - 1, CY, 1, CH, BLACK);
for (let g = 1; g < 4; g++) hline(CX + 1, CY + (g * CH) / 4, CW - 2, LIGHT, 1);
drawText('$52K', CX + 6, CY + 6, 1, GREY);
drawText('$49K', CX + 6, CY + CH - 16, 1, RED);
const pts: [number, number][] = [
  [CX + 14, CY + 22], [CX + 60, CY + 30], [CX + 104, CY + 26], [CX + 148, CY + 48],
  [CX + 192, CY + 44], [CX + 228, CY + 74], [CX + 262, CY + 88], [CX + 288, CY + 100],
];
for (let i = 0; i < pts.length - 1; i++) line(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], RED, 3);
// Down arrow at the end of the line.
line(pts[7]![0] - 2, pts[7]![1] - 12, pts[7]![0], pts[7]![1], RED, 3);
line(pts[7]![0] + 2, pts[7]![1] - 12, pts[7]![0], pts[7]![1], RED, 3);
drawText('BTC / USD - 5 DEC', CX + 6, CY + CH + 6, 1, GREY);

hline(M, 262, W - 2 * M, BLACK, 3);
drawText('IN BRIEF - 27 MORE STORIES FROM AROUND THE WORLD', M, 274, 1, RED);

// ------------------------------------------------------------------ grid ----
// 3 columns x 9 rows, column-major order, one brief per cell.
const COLS = [M, 360, 696];
const COLW = 304;
const GRID_TOP = 296;
const ROW_H = 70;
vline(344, GRID_TOP, 9 * ROW_H, LIGHT, 1);
vline(680, GRID_TOP, 9 * ROW_H, LIGHT, 1);
BRIEFS.forEach((b, i) => {
  const col = (i / 9) | 0;
  const row = i % 9;
  const x = COLS[col]!;
  const y = GRID_TOP + row * ROW_H;
  const num = String(i + 1);
  const numW = textWidth(num + ' ', 2);
  // Red story number, headline beside it (wraps to 2 lines max).
  drawText(num, x, y, 2, RED);
  const headLines = wrap(b.head, 2, COLW - numW, 2);
  headLines.forEach((ln, j) => drawText(ln, x + numW, y + j * 15, 2, BLACK));
  // One short deck, scale 1, up to 2 lines, full column width.
  const deckLines = wrap(b.deck, 1, COLW, 2);
  deckLines.forEach((ln, j) => drawText(ln, x, y + headLines.length * 15 + 4 + j * 9, 1, BLACK));
  hline(x, y + ROW_H - 8, COLW, LIGHT, 1);
});

// --------------------------------------------------- the day in numbers ----
drawText('THE DAY IN NUMBERS', M, 928, 1, RED);
rect(M, 938, W - 2 * M, 62, BLACK);
drawCentered('$50,000 · 6 MONTHS · 5 DEAD / 62 DEAD · $2.8BN · 33%', 962, 2, [255, 255, 255]);
drawCentered('ALL 28 STORIES DATED 5 DECEMBER 2026', 1004, 1, GREY);

// ------------------------------------------------------------------ main ----
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePNG();
writeFileSync(join(outDir, 'entry.png'), png);
console.error(`wrote entry.png: ${png.length} bytes, ${W}x${H}, ${1 + BRIEFS.length} stories`);
