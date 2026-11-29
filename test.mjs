// Local tests for news-image-20261129 (run: node test.mjs).
// (a) Run main.ts twice into two fresh dirs; the two entry.png files must
//     be byte-identical (same sha256).
// (b) Validate the PNG: magic bytes, IHDR dimensions <= 1024x1024, every
//     chunk's CRC intact, IEND present, file size <= 1048576 bytes, and the
//     IDAT payload inflates to exactly 1024 rows of 1024 RGB pixels.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { inflateSync } from "node:zlib";

const ROOT = new URL(".", import.meta.url).pathname;
const sha256 = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");

function crc32(buf) {
  const table = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let c = 0xffffffff;
  for (const b of buf) c = table[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function run(dir) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  execFileSync("node", ["main.ts"], { cwd: ROOT, env: { ...process.env, MAKEFUN_OUTPUT_DIR: dir } });
}

function validatePng(path) {
  const b = readFileSync(path);
  const checks = [];
  const ok = (name, cond) => checks.push([name, !!cond]);
  ok("PNG magic bytes", b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])));
  ok("file size <= 1048576 bytes", b.length <= 1048576);
  let off = 8;
  let w = 0;
  let h = 0;
  let sawIEND = false;
  const idat = [];
  let chunksOk = true;
  while (off + 8 <= b.length) {
    const len = b.readUInt32BE(off);
    const type = b.toString("ascii", off + 4, off + 8);
    const data = b.subarray(off + 8, off + 8 + len);
    const stored = b.readUInt32BE(off + 8 + len);
    if (crc32(Buffer.concat([Buffer.from(type, "ascii"), data])) !== stored) chunksOk = false;
    if (type === "IHDR") {
      w = b.readUInt32BE(off + 8);
      h = b.readUInt32BE(off + 12);
    }
    if (type === "IDAT") idat.push(data);
    if (type === "IEND") {
      sawIEND = true;
      break;
    }
    off += 12 + len;
  }
  ok("all chunk CRCs valid", chunksOk);
  ok("IHDR width <= 1024", w > 0 && w <= 1024);
  ok("IHDR height <= 1024", h > 0 && h <= 1024);
  ok("IEND chunk present", sawIEND);
  const raw = inflateSync(Buffer.concat(idat));
  ok("IDAT inflates to 1024 rows x (1 + 1024*3) bytes", raw.length === 1024 * (1 + 1024 * 3));
  ok("every scanline uses filter 0", [...Array(1024)].every((_, y) => raw[y * (1 + 1024 * 3)] === 0));
  return { checks, w, h, bytes: b.length };
}

const a = `${ROOT}test-run-a`;
const c = `${ROOT}test-run-b`;
run(a);
run(c);
const ha = sha256(`${a}/entry.png`);
const hb = sha256(`${c}/entry.png`);
const v = validatePng(`${a}/entry.png`);

console.log(`run A sha256: ${ha}`);
console.log(`run B sha256: ${hb}`);
console.log(`byte-identical: ${ha === hb}`);
console.log(`dimensions: ${v.w}x${v.h}, bytes: ${v.bytes}`);
let fail = ha !== hb ? 1 : 0;
for (const [name, passed] of v.checks) {
  console.log(`[${passed ? "PASS" : "FAIL"}] ${name}`);
  if (!passed) fail = 1;
}
console.log(fail === 0 ? "ALL TESTS PASSED" : "TESTS FAILED");
process.exit(fail);
