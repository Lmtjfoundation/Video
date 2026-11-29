import path from "path";

/** Where finished films are made on this server (the GPU pipeline's working folder). */
export const filmRoot = () => path.resolve(process.env.FILM_DIR || "/data/film");

/** A finished MP4 inside the film folder, or null: nothing else on the server can be imported. */
export function filmFile(p: unknown, root = filmRoot()): string | null {
  if (typeof p !== "string" || !p.trim()) return null;
  const full = path.resolve(root, p);
  return full.startsWith(root + path.sep) && /\.mp4$/i.test(full) ? full : null;
}
