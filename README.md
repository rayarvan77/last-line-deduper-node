# Last-Line Deduper (Node 22)

[![make.fun · u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/rayarvan77/last-line-deduper-node/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/rayarvan77/last-line-deduper-node/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

Entry for the [make.fun](https://make.fun) bounty
[Last-Line Deduper: fastest Node 22 dedup](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133):
keep one copy of every distinct line of a UTF-8 text file — the copy at
its last occurrence — in order of those last occurrences, byte-exactly,
with as little CPU time as possible.

The key idea is to read the file from the end towards the start: the
first time a line shows up during that backward walk is, by
definition, its last occurrence in the file, so that copy is the one
to keep and every earlier copy can be dropped. Working on the raw
bytes instead of decoded text keeps the result byte-exact — nothing
is normalised, re-encoded, or trimmed, so the surviving lines come
out exactly as they went in.

## How it works

`main.ts` (Node 22, built-in modules only) reads the single file in
`/input` and writes `/output/<id>.out` (honouring `MAKEFUN_INPUT_DIR` /
`MAKEFUN_OUTPUT_DIR` when set, for local grading).

- The input buffer is walked **backwards** line by line. The first time
  a line is met from the end is its last occurrence, so it is kept
  exactly when it is not already in the table of lines met so far.
- Finding a line and hashing it are one pass: the backward scan hashes
  each byte as it passes.
- The table is a custom open-addressing hash table (`Int32Array` slots,
  linear probing, sized from the file size, doubling if the distinct
  count outgrows it). A probe hit is accepted only after comparing
  **all bytes**, so hash collisions can never merge distinct lines.
- Kept lines are compacted **in place** against the end of the input
  buffer; the answer is the buffer's tail. No decoding anywhere, so a
  byte-order mark, CR and Unicode line separators are ordinary bytes
  and only LF ends a line.

Benchmarked against split-into-lines + `Set`, `Buffer.lastIndexOf`
scanning, and collect-then-copy variants on the 4.1 MB practice file
and synthetic ~5.5 MB files; the fused backward scan with in-place
compaction was fastest and is what ships. All six public examples
(including the practice file) reproduce byte-identically.
