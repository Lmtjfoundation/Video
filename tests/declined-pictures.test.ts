import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "ghost-post-declined-"));
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "0".repeat(64);

const scene = (visual: string) => ({ narration: "He counts the money.", onScreen: "", visual, edit: "", sfx: "", seconds: 4, move: "push_in", effects: [], frame: "full", titleStyle: "whisper" }) as never;

/**
 * A film used to stop when the safety check declined one picture (Video Lab, "And The Money Is Good", Dec 10).
 * Now a declined picture is tried again more gently, and only a scene that's declined every way borrows a neighbour's.
 */
describe("a picture the safety check declines doesn't stop the film", () => {
  it("tries again with gentler words and no reference photos, then as an empty shot of the place", async () => {
    const { scenePicture } = await import("@/lib/movie-maker-render");
    const { MediaGenError } = await import("@/lib/gemini-media");
    const asked: { prompt: string; refs?: unknown[] }[] = [];
    const ref = { mimeType: "image/png", base64: "cG5n" };
    const third = async (p: { prompt: string; refs?: unknown[] }) => {
      asked.push(p);
      if (asked.length < 3) throw new MediaGenError("The AI service's content filter declined this picture. Try different wording.", "blocked");
      return { bytes: Buffer.from("picture") };
    };
    const bytes = await scenePicture(scene("A man with a gun counts drug money in a smoky back room"), { look: "Gritty 1970s film. Rex: scarred face", plainLook: "Gritty 1970s film", refs: [ref] }, third);
    expect(String(bytes)).toBe("picture");
    expect(asked[0].refs).toEqual([ref]);
    expect(asked[0].prompt).toMatch(/gun/);
    expect(asked[1].refs).toBeUndefined();
    expect(asked[1].prompt).not.toMatch(/\bgun\b|\bdrug\b|Rex/i);
    expect(asked[1].prompt).toMatch(/counts money in a smoky back room/);
    expect(asked[2].prompt).toMatch(/no people in frame/);
  });

  it("gives up on the scene (null) only when every try is declined, and still stops for real problems", async () => {
    const { scenePicture } = await import("@/lib/movie-maker-render");
    const { MediaGenError } = await import("@/lib/gemini-media");
    let n = 0;
    const declined = async () => {
      n++;
      throw new MediaGenError("declined", "blocked");
    };
    expect(await scenePicture(scene("x"), { look: "", plainLook: "" }, declined)).toBeNull();
    expect(n).toBe(3);
    const outage = async () => {
      throw new MediaGenError("Vueio's picture maker isn't set up.", "config");
    };
    await expect(scenePicture(scene("x"), { look: "", plainLook: "" }, outage)).rejects.toMatchObject({ kind: "config" });
  });

  it("borrows the nearest picture, the one before it first", async () => {
    const { nearestMade, soften } = await import("@/lib/movie-maker-render");
    expect(nearestMade([true, false, true], 1)).toBe(0);
    expect(nearestMade([false, false, true], 0)).toBe(2);
    expect(nearestMade([false, true, false, false], 3)).toBe(1);
    expect(nearestMade([false, false], 0)).toBe(-1);
    expect(soften("Blood on the floor, a knife by the door.")).toBe("on the floor, a by the door.");
  });
});
