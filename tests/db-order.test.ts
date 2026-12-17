import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "vueio-db-order-"));
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "0".repeat(64);
delete process.env.SUPABASE_URL;
delete process.env.DATABASE_URL;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("saved rows list newest first", () => {
  it("keeps the order of saves made in the same millisecond", async () => {
    const { asUser, db } = await import("@/lib/db");
    vi.spyOn(Date, "now").mockReturnValue(1_765_000_000_000); // every save below lands in the same millisecond
    await asUser("usr_order", async () => {
      for (let i = 1; i <= 12; i++) await db().upsert("stories", { id: `s${i}` });
      expect((await db().all<{ id: string }>("stories")).map((r) => r.id)).toEqual(["s12", "s11", "s10", "s9", "s8", "s7", "s6", "s5", "s4", "s3", "s2", "s1"]);
      // Saving a row again brings it to the top, even when it was first saved before the others.
      await db().upsert("stories", { id: "s1" });
      await db().upsert("stories", { id: "s3" });
      expect((await db().all<{ id: string }>("stories", 4)).map((r) => r.id)).toEqual(["s3", "s1", "s12", "s11"]);
      // The rows of one save follow their order in it: the last one is the newest.
      await db().upsertMany("stories", [{ id: "s7" }, { id: "s5" }, { id: "s2" }]);
      expect((await db().all<{ id: string }>("stories", 3)).map((r) => r.id)).toEqual(["s2", "s5", "s7"]);
    });
  });

  it("never goes back in time when the clock does", async () => {
    const { asUser, db } = await import("@/lib/db");
    const now = vi.spyOn(Date, "now").mockReturnValue(1_765_000_100_000);
    await asUser("usr_clock", async () => {
      await db().upsert("stories", { id: "first" });
      now.mockReturnValue(1_765_000_000_000); // the system clock steps back 100 s
      await db().upsert("stories", { id: "second" });
      expect((await db().all<{ id: string }>("stories")).map((r) => r.id)).toEqual(["second", "first"]);
    });
  });
});
