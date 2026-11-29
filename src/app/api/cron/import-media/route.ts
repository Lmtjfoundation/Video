import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { cronAuthorized, fail, handle, ok } from "@/lib/http-api";
import { findUserByEmail } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { storeFilePath } from "@/lib/media";
import { filmFile } from "@/lib/owner-import";

export const dynamic = "force-dynamic";
export const maxDuration = 600;

/**
 * Owner tool (server access only): put a finished film made on this server into someone's Media Library, privately.
 * Body: { email, path (an .mp4 inside the film folder), name }. The original stays where it is.
 */
export const POST = handle(async (req: Request) => {
  if (!cronAuthorized(req)) return fail("Unauthorized", 401);
  const b = (await req.json().catch(() => ({}))) as { email?: string; path?: string; name?: string };
  const user = await findUserByEmail(String(b.email ?? ""));
  if (!user) return fail("No account with that email.", 404);
  const src = filmFile(b.path);
  if (!src) return fail("Only an .mp4 inside the film folder can be imported.");
  const size = await fs.stat(src).then((s) => s.size, () => 0);
  if (!size) return fail("That file isn't there.", 404);
  const tmp = path.join(os.tmpdir(), `import-${Date.now()}.mp4`);
  await fs.copyFile(src, tmp);
  try {
    const name = (String(b.name ?? "").trim() || path.basename(src)).replace(/[\\/:*?"<>|]/g, "").slice(0, 160);
    const item = await asUser(user.id, () => storeFilePath(user.id, { name, type: "video/mp4", path: tmp }));
    return ok({ id: item.id, name: item.name, size: item.size });
  } finally {
    await fs.rm(tmp, { force: true });
  }
});
