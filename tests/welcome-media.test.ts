import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Every picture and video the welcome page points at is in public/, so visitors never get a broken player or link preview. */
describe("welcome page media", () => {
  it("references only files that exist", () => {
    const page = readFileSync("src/app/welcome/page.tsx", "utf8");
    const paths = [...new Set([...page.matchAll(/\/promo\/[\w./-]+\.(?:jpg|png|mp4|webm)/g)].map((m) => m[0]))];
    expect(paths).toContain("/promo/vueio-ad-web.mp4");
    for (const p of paths) expect(existsSync(`public${p}`), p).toBe(true);
  });
});
