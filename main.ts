// Last-Line Deduper — keep each distinct line's last occurrence, in order
// of those last occurrences, byte-exactly. Node 22, built-ins only.
//
// Walk the input buffer backwards line by line. The first time (from the
// end) a line is met is its last occurrence, so a line is kept exactly
// when it is not already in the table of lines met so far. Kept lines
// are compacted in place against the end of the same buffer: the write
// cursor never passes the line being read (kept bytes so far cannot
// exceed the suffix already scanned), so no second buffer and no list
// of kept lines is needed, and the answer is the buffer's tail.
//
// Lines are compared by all their bytes: the table is an open-addressing
// hash table keyed by a hash of the whole line, and a probe hit is only
// accepted after a full byte comparison, so hash collisions (including
// crafted ones for common 32-bit hashes) cannot merge distinct lines.
// The table stores each kept line's compacted position, whose bytes are
// the line itself. Nothing is decoded, so a byte-order mark, CR, U+2028
// and friends are ordinary bytes and only LF ends a line.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

const name = readdirSync(inputDir).find((n) => n.endsWith(".in")) as string;
const buf = readFileSync(inputDir + "/" + name);

// One slot per six input bytes: most lines are a handful of bytes and
// many repeat, so this keeps the load low without paying to zero a huge
// table on every run. If a file turns out to hold far more distinct
// lines than that allows, the table doubles and rehashes (below).
let cap = 1024;
while (cap < buf.length / 6) cap <<= 1;
let mask = cap - 1;
let starts = new Int32Array(cap).fill(-1);
let lens = new Int32Array(cap);
let count = 0;
let growAt = (cap * 7) / 10; // grow before probing gets long

function hashLine(start: number, len: number): number {
  // Same hash the backward scan computes inline: bytes from last to
  // first, then the length folded in. Only used when rehashing.
  let h = 0x811c9dc5;
  for (let i = start + len - 1; i >= start; i--) {
    h = Math.imul(h ^ buf[i], 0x9e3779b1);
  }
  h ^= len;
  h ^= h >>> 15;
  return h;
}

function grow(): void {
  const oldStarts = starts;
  const oldLens = lens;
  cap <<= 1;
  mask = cap - 1;
  starts = new Int32Array(cap).fill(-1);
  lens = new Int32Array(cap);
  growAt = (cap * 7) / 10;
  for (let i = 0; i < oldStarts.length; i++) {
    const s = oldStarts[i];
    if (s === -1) continue;
    const len = oldLens[i];
    let idx = hashLine(s, len) & mask;
    while (starts[idx] !== -1) idx = (idx + 1) & mask;
    starts[idx] = s;
    lens[idx] = len;
  }
}

let write = buf.length;
// `end` is the index of the LF ending the current line.
let end = buf.length - 1;
while (end >= 0) {
  // Scan back to the previous LF, hashing the line's bytes as they pass,
  // so finding the line and hashing it are a single pass over its bytes.
  let i = end - 1;
  let h = 0x811c9dc5;
  while (i >= 0 && buf[i] !== 10) {
    h = Math.imul(h ^ buf[i], 0x9e3779b1);
    i--;
  }
  const start = i + 1;
  const len = end - start;
  h ^= len;
  h ^= h >>> 15;

  let idx = h & mask;
  for (;;) {
    const s = starts[idx];
    if (s === -1) {
      // Last occurrence: compact the line (with its LF) to the cursor.
      // The destination is at or after `start`, so copy backwards to
      // stay correct where source and destination overlap.
      write -= len + 1;
      if (write !== start) {
        for (let j = len - 1; j >= 0; j--) buf[write + j] = buf[start + j];
        buf[write + len] = 10;
      }
      starts[idx] = write;
      lens[idx] = len;
      if (++count >= growAt) grow();
      break;
    }
    if (lens[idx] === len) {
      let same = true;
      for (let j = 0; j < len; j++) {
        if (buf[s + j] !== buf[start + j]) {
          same = false;
          break;
        }
      }
      if (same) break; // seen later in the file: this copy is dropped
    }
    idx = (idx + 1) & mask;
  }
  end = i;
}

writeFileSync(outputDir + "/" + name.slice(0, -3) + ".out", buf.subarray(write));
