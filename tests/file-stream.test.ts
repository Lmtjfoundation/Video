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
  return new Uint8Array(await new Response(s).arrayBuffer());
}

/**
 * Byte-for-byte comparison. toEqual walks a 1 MB array element by element (about 2 s), which runs past the 5 s
 * test timeout when CI runs every test file at once.
 */
function sameBytes(got: Uint8Array, want: Uint8Array) {
  expect(got.length).toBe(want.length);
  expect(Buffer.from(got.buffer, got.byteOffset, got.byteLength).equals(Buffer.from(want.buffer, want.byteOffset, want.byteLength))).toBe(true);
}

describe("fileStream", () => {
  it("streams the whole file", async () => {
    sameBytes(await readAll(fileStream(file)), data);
  });
  it("streams an inclusive byte range", async () => {
    sameBytes(await readAll(fileStream(file, 1000, 300_999, 4096)), data.subarray(1000, 301_000));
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
