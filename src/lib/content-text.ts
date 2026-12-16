/* Content helpers with no file access, safe in client components: what a
   visitor sees of a passage, and where a project's picture is served. */

/** A passage without the designer's "TODO: …" notes to himself: what a visitor sees. */
export function writtenText(body: string) {
  return body
    .split(/\n{2,}/)
    .filter((p) => !/^TODO\b/.test(p.trim()))
    .join("\n\n")
    .trim();
}

/** Where a project's visual is served from (signed-in visitors only). */
export const mediaSrc = (slug: string, file: string) => `/api/media/${slug}/${file}`;
