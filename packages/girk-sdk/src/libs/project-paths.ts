/**
 * Match complete segments (drafts), filenames (notes.md), translated stems
 * (notes for notes:nl.md), or a site-relative prefix (blog/drafts).
 */
export const isIgnoredPath = (relativePath: string, ignore: string[] = []): boolean => {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
  const segments = normalized.split("/");
  const stem = segments[segments.length - 1].replace(/\.md$/, "").split(":")[0];

  return ignore.some((entry) => {
    const rule = entry
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\/+|\/+$/g, "")
      .toLowerCase();
    if (!rule) return false;
    if (rule.includes("/")) return normalized === rule || normalized.startsWith(`${rule}/`);
    return segments.includes(rule) || stem === rule;
  });
};
