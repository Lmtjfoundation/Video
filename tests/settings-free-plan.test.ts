import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "ghost-post-settings-free-"));
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "0".repeat(64);
process.env.SETUP_CODE = "test-setup-code";
for (const k of ["SUPABASE_URL", "DATABASE_URL"]) delete process.env[k];

describe("saving settings on the Free plan", () => {
  const ctx = () => ({ params: Promise.resolve({}) });

  it("isn't blocked by the default posts per day; only choosing more than the plan allows is refused", async () => {
    const { createSession, createUser, sessionCookie } = await import("@/lib/auth");
    const settings = await import("@/app/api/settings/route");
    await createUser({ email: "owner@example.com", password: "Correct-horse-battery-9", setupCode: "test-setup-code" });
    const member = await createUser({ email: "free@example.com", password: "Correct-horse-battery-9" });
    expect(member.plan).toBe("free");
    const cookie = sessionCookie(await createSession(member.id)).split(";")[0];
    const call = (method: "GET" | "PUT", body?: unknown) =>
      settings[method](
        new Request("http://app.test/api/settings", { method, headers: { cookie, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }),
        ctx(),
      );

    // The Settings page sends every setting with each save, including the default 3 posts a day (Free allows 1).
    const page = await (await call("GET")).json();
    expect(page.postsPerDay).toBe(3);
    let r = await call("PUT", { ...page, matureVideo: true, matureVideoAdult: true });
    expect(r.status).toBe(200);
    const saved = await r.json();
    expect(saved.matureVideo).toBe(true);
    expect(saved.postsPerDay).toBe(1); // brought down to what Free allows

    // Choosing more than the plan allows is still refused, with the upgrade message.
    r = await call("PUT", { ...saved, postsPerDay: 2 });
    expect(r.status).toBe(402);
    expect((await r.json()).error).toBe("Free allows 1 post a day per platform. Upgrade for more.");
    expect((await (await call("GET")).json()).postsPerDay).toBe(1);
  });
});
