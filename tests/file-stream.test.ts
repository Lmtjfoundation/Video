import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { fileStream } from "@/lib/file-stream";

const dir = mkdtempSync(path.join(tmpdir(), "fs-test-"));
const file = path.join(dir, "a.bin");
const data = new Uint8Array(1_000_000).map((_, i) => i % 251);
writeFileSync(file, data);

async function readAll(s: ReadableStream<Uint8Array>) {
  return Buffer.from(await new Response(s).arrayBuffer());
}

// Compare bytes with Buffer.equals: toEqual walks a million-element array one item at a time,
// which took 2-7 s and tripped vitest's 5 s timeout on busy CI runners.
function expectSameBytes(actual: Buffer, expected: Uint8Array) {
  expect(actual.length).toBe(expected.length);
  expect(actual.equals(expected)).toBe(true);
}

describe("fileStream", () => {
  it("streams the whole file", async () => {
    expectSameBytes(await readAll(fileStream(file)), data);
  });
  it("streams an inclusive byte range", async () => {
    expectSameBytes(await readAll(fileStream(file, 1000, 300_999, 4096)), data.subarray(1000, 301_000));
  });
  it("survives the client cancelling mid-stream", async () => {
    const r = fileStream(file, 0, undefined, 1024).getReader();
    await r.read();
    await r.cancel();
    await new Promise((ok) => setTimeout(ok, 50));
    expect((await r.read().catch(() => ({ done: true }))).done).toBe(true);
  });
  it("errors cleanly on a missing file", async () => {
    await expect(readAll(fileStream(path.join(dir, "nope")))).rejects.toThrow();
  });
});
