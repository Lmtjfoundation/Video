import { describe, expect, it } from "vitest";
import { filmFile } from "@/lib/owner-import";

describe("owner media import", () => {
  it("accepts only an .mp4 inside the film folder", () => {
    expect(filmFile("secondline-ep1/Second Line - Ep1 Brass & Blood - 4K.mp4", "/data/film")).toBe("/data/film/secondline-ep1/Second Line - Ep1 Brass & Blood - 4K.mp4");
    expect(filmFile("/data/film/x/a.MP4", "/data/film")).toBe("/data/film/x/a.MP4");
    expect(filmFile("../../etc/passwd", "/data/film")).toBeNull();
    expect(filmFile("/data/film-other/a.mp4", "/data/film")).toBeNull();
    expect(filmFile("/etc/ghostpost/env", "/data/film")).toBeNull();
    expect(filmFile("secondline-ep1/mix.wav", "/data/film")).toBeNull();
    expect(filmFile(undefined, "/data/film")).toBeNull();
  });
});
