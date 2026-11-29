// news-image-20261129 — a one-page newspaper image summing up the real world
// news of Sunday, 29 November 2026. Written from scratch in this session.
// Pure Node standard library: a hand-built 5x7 bitmap font, a tiny PNG
// encoder (zlib + CRC32), and a fixed layout. No network, no randomness,
// no timestamps: two runs write byte-identical output.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

// ------------------------------------------------------------------ font
// 5x7 bitmap font. Each glyph is 7 rows; each row is a 5-bit mask, bit 4
// is the leftmost pixel. Only the characters this page uses are defined.
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  a: [0x00, 0x00, 0x0e, 0x01, 0x0f, 0x11, 0x0f],
  b: [0x10, 0x10, 0x16, 0x19, 0x11, 0x11, 0x1e],
  c: [0x00, 0x00, 0x0e, 0x11, 0x10, 0x11, 0x0e],
  d: [0x01, 0x01, 0x0d, 0x13, 0x11, 0x11, 0x0f],
  e: [0x00, 0x00, 0x0e, 0x11, 0x1f, 0x10, 0x0e],
  f: [0x06, 0x08, 0x08, 0x1e, 0x08, 0x08, 0x08],
  g: [0x00, 0x0f, 0x11, 0x11, 0x0f, 0x01, 0x0e],
  h: [0x10, 0x10, 0x16, 0x19, 0x11, 0x11, 0x11],
  i: [0x04, 0x00, 0x0c, 0x04, 0x04, 0x04, 0x0e],
  j: [0x02, 0x00, 0x06, 0x02, 0x02, 0x12, 0x0c],
  k: [0x10, 0x10, 0x12, 0x14, 0x18, 0x14, 0x12],
  l: [0x0c, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  m: [0x00, 0x00, 0x1a, 0x15, 0x15, 0x15, 0x15],
  n: [0x00, 0x00, 0x16, 0x19, 0x11, 0x11, 0x11],
  o: [0x00, 0x00, 0x0e, 0x11, 0x11, 0x11, 0x0e],
  p: [0x00, 0x00, 0x1e, 0x11, 0x11, 0x1e, 0x10],
  q: [0x00, 0x00, 0x0d, 0x13, 0x11, 0x0f, 0x01],
  r: [0x00, 0x00, 0x16, 0x19, 0x10, 0x10, 0x10],
  s: [0x00, 0x00, 0x0f, 0x10, 0x0e, 0x01, 0x1e],
  t: [0x08, 0x08, 0x1e, 0x08, 0x08, 0x09, 0x06],
  u: [0x00, 0x00, 0x11, 0x11, 0x11, 0x13, 0x0d],
  v: [0x00, 0x00, 0x11, 0x11, 0x11, 0x0a, 0x04],
  w: [0x00, 0x00, 0x11, 0x11, 0x15, 0x15, 0x0a],
  x: [0x00, 0x00, 0x11, 0x0a, 0x04, 0x0a, 0x11],
  y: [0x00, 0x00, 0x11, 0x11, 0x0f, 0x01, 0x0e],
  z: [0x00, 0x00, 0x1f, 0x02, 0x04, 0x08, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  ";": [0, 0x0c, 0x0c, 0, 0x0c, 0x04, 0x08],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  "?": [0x0e, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
  "-": [0, 0, 0, 0x1f, 0, 0, 0],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  '"': [0x0a, 0x0a, 0x0a, 0, 0, 0, 0],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "/": [0x01, 0x01, 0x02, 0x04, 0x08, 0x10, 0x10],
  "%": [0x19, 0x19, 0x02, 0x04, 0x08, 0x13, 0x13],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "+": [0, 0x04, 0x04, 0x1f, 0x04, 0x04, 0],
  "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
  $: [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  "*": [0, 0x04, 0x15, 0x0e, 0x15, 0x04, 0],
};

// ------------------------------------------------------------- canvas
const W = 1024;
const H = 1024;
const PAPER: [number, number, number] = [247, 242, 231];
const INK: [number, number, number] = [17, 17, 17];
const RED: [number, number, number] = [178, 34, 34];
const BLUE: [number, number, number] = [31, 58, 95];
const GREY: [number, number, number] = [90, 86, 76];

const px = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  px[i * 3] = PAPER[0];
  px[i * 3 + 1] = PAPER[1];
  px[i * 3 + 2] = PAPER[2];
}

function setPixel(x: number, y: number, c: [number, number, number]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  px[o] = c[0];
  px[o + 1] = c[1];
  px[o + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: [number, number, number]): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPixel(xx, yy, c);
  }
}

function hline(x: number, y: number, w: number, t: number, c: [number, number, number]): void {
  rect(x, y, w, t, c);
}

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale; // 5px glyph + 1px gap, no trailing gap
}

function drawChar(ch: string, x: number, y: number, scale: number, c: [number, number, number]): void {
  const g = FONT[ch];
  if (!g) return;
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if (g[r] & (1 << (4 - col))) rect(x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}

function drawText(s: string, x: number, y: number, scale: number, c: [number, number, number]): void {
  for (let i = 0; i < s.length; i++) drawChar(s[i], x + i * 6 * scale, y, scale, c);
}

function drawCentered(s: string, cx: number, y: number, scale: number, c: [number, number, number]): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}

// Word-wrap plain text to lines that fit maxWidth pixels at the given scale.
function wrap(s: string, maxWidth: number, scale: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur === "" ? w : cur + " " + w;
    if (textWidth(trial, scale) <= maxWidth) {
      cur = trial;
    } else {
      if (cur !== "") lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

function paragraph(s: string, x: number, y: number, maxWidth: number, scale: number, c: [number, number, number]): number {
  const lines = wrap(s, maxWidth, scale);
  const lh = 9 * scale; // 7px glyph + 2px leading
  for (let i = 0; i < lines.length; i++) drawText(lines[i], x, y + i * lh, scale, c);
  return y + lines.length * lh;
}

// A small kicker label above a story: coloured bar + uppercase label.
function kicker(label: string, x: number, y: number, c: [number, number, number]): number {
  rect(x, y, 10, 14, c);
  drawText(label, x + 16, y, 2, c);
  return y + 22;
}

// ------------------------------------------------------------- PNG write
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
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------- masthead
const M = 36; // page margin
rect(0, 0, W, 10, INK);
drawCentered("THE WORLD TODAY", W / 2, 30, 7, INK);
hline(M, 92, W - 2 * M, 3, INK);
hline(M, 98, W - 2 * M, 1, INK);
drawCentered("SUNDAY, 29 NOVEMBER 2026", W / 2, 110, 3, RED);
drawCentered("THE DAY'S WORLD NEWS - IN ONE PAGE", W / 2, 136, 2, GREY);
hline(M, 162, W - 2 * M, 3, INK);

// ------------------------------------------------------------- lead story: Spain votes
let y = kicker("EUROPE  -  LEAD STORY", M, 180, RED);
drawText("SPAIN VOTES IN SNAP", M, y, 4, INK);
drawText("GENERAL ELECTION", M, y + 36, 4, INK);
y += 80;
y = paragraph(
  "38.7 million Spaniards vote today in a snap general election for all 350 seats of Congress; 176 seats are needed for a majority. Polls open 09:00-20:00 CET and early polls favour the conservative People's Party.",
  M, y, W - 2 * M, 2, INK,
);
hline(M, y + 10, W - 2 * M, 2, INK);

// ------------------------------------------------------------- row 1: Taiwan | Afghanistan
const COLW = Math.floor((W - 2 * M - 24) / 2);
let y1 = y + 26;
let ya = kicker("ASIA  -  TAIWAN", M, y1, BLUE);
drawText("KMT WINS LOCAL", M, ya, 3, INK);
drawText("ELECTIONS", M, ya + 26, 3, INK);
ya += 58;
ya = paragraph(
  "The opposition KMT takes 11 of 22 mayor and county posts, against 10 for the DPP and one independent. Voters also back restarting nuclear power: the referendum passes with 62% yes, 7.43m votes to 4.56m.",
  M, ya, COLW, 2, INK,
);

const X2 = M + COLW + 24;
let yb = kicker("ASIA  -  AFGHANISTAN", X2, y1, BLUE);
drawText("SCHOOL BLAST", X2, yb, 3, INK);
drawText("KILLS 10", X2, yb + 26, 3, INK);
yb += 58;
yb = paragraph(
  "An explosion at a mining-explosives depot beside a school in Asadabad, Kunar, kills 10 people and wounds 110, most of them children. Rescue teams search the rubble through Saturday morning.",
  X2, yb, COLW, 2, INK,
);
const yRow1 = Math.max(ya, yb);
hline(M, yRow1 + 10, W - 2 * M, 2, INK);

// ------------------------------------------------------------- row 2: California | Israel
let y2 = yRow1 + 26;
let yc = kicker("AMERICAS  -  CALIFORNIA", M, y2, BLUE);
drawText("QUAKE SHAKES", M, yc, 3, INK);
drawText("LOS ANGELES", M, yc + 26, 3, INK);
yc += 58;
yc = paragraph(
  "A magnitude 5.0 earthquake strikes off Manhattan Beach and is felt across Los Angeles. No major damage is reported, though smoke is seen at the El Segundo refinery.",
  M, yc, COLW, 2, INK,
);

let yd = kicker("MIDDLE EAST  -  ISRAEL", X2, y2, BLUE);
drawText("NETANYAHU OFFERS", X2, yd, 3, INK);
drawText("RIVAL FIRST TURN", X2, yd + 26, 3, INK);
yd += 58;
yd = paragraph(
  "Prime Minister Netanyahu offers former military chief Gadi Eisenkot the first turn as premier in a proposed unity government. Coalition talks are set for today, 29 November.",
  X2, yd, COLW, 2, INK,
);
const yRow2 = Math.max(yc, yd);
hline(M, yRow2 + 10, W - 2 * M, 2, INK);

// ------------------------------------------------------------- row 3: sport
let y3 = yRow2 + 26;
let ye = kicker("SPORT  -  DAVIS CUP", M, y3, RED);
drawText("SPAIN INTO DAVIS", M, ye, 3, INK);
drawText("CUP FINAL", M, ye + 26, 3, INK);
ye += 58;
ye = paragraph(
  "Spain beats Great Britain 2-0 in Bologna: Jodar defeats Norrie 6-2, 7-5 and Alcaraz defeats Fery 6-2, 6-1.",
  M, ye, COLW, 2, INK,
);

let yf = kicker("SPORT  -  CHESS", X2, y3, RED);
drawText("WORLD CHESS", X2, yf, 3, INK);
drawText("LEVEL AT 2-2", X2, yf + 26, 3, INK);
yf += 58;
yf = paragraph(
  "Sindarov holds champion Gukesh to a draw in Game 4 of the World Chess Championship in Geneva; the match is level at 2-2.",
  X2, yf, COLW, 2, INK,
);
const yRow3 = Math.max(ye, yf);
hline(M, yRow3 + 10, W - 2 * M, 2, INK);

// ------------------------------------------------------------- also today strip
let y4 = yRow3 + 18;
drawText("ALSO TODAY", M, y4, 2, RED);
y4 += 20;
y4 = paragraph(
  "MYANMAR: airstrikes kill about 60, 21 at a wedding. * USA: hackers breach Air Force cloud Cloud One. * USA: storm cuts power to 160,000 homes.",
  M, y4, W - 2 * M, 2, INK,
);

// ------------------------------------------------------------- footer
hline(M, 996, W - 2 * M, 2, INK);
drawCentered("Sources: Reuters, BBC, The Hindu, The New York Times - reported 29 November 2026", W / 2, 1006, 1, GREY);

// ------------------------------------------------------------- write the image
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/entry.png`, encodePng());
