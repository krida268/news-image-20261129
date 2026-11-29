# TESTS — news-image-20261129

Run: `node test.mjs` (Node 24.22.1, 29 Nov 2026 ~00:08 WIB)

## Test (a) — determinism: two runs, byte-identical output

- Run A sha256: `c3465c53ab0b40dd3918aa4715641f4cb53e86cb885bc67773b4518449c127bc`
- Run B sha256: `c3465c53ab0b40dd3918aa4715641f4cb53e86cb885bc67773b4518449c127bc`
- byte-identical: **true**

## Test (b) — PNG validity and gate limits

- [PASS] PNG magic bytes
- [PASS] file size <= 1048576 bytes (actual: 22515 bytes)
- [PASS] all chunk CRCs valid
- [PASS] IHDR width <= 1024 (1024)
- [PASS] IHDR height <= 1024 (1024)
- [PASS] IEND chunk present
- [PASS] IDAT inflates to 1024 rows x (1 + 1024*3) bytes
- [PASS] every scanline uses filter 0

**ALL TESTS PASSED** (exit 0)

## Visual check

Rendered `out/entry.png` and inspected it: masthead "THE WORLD TODAY",
date "SUNDAY, 29 NOVEMBER 2026" in red, lead story Spain election, six
stories in two-column rows, "ALSO TODAY" strip, sources footer — all
legible, no overlap, no clipped text. (A first render clipped the
"ALSO TODAY" third line; the strip was shortened to two lines and the
footer moved to y=996/1006, then re-verified.)
