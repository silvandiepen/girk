// Capture entire example trees. A package release changes only the generator version.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";

const reference = new URL("./example-output.json", import.meta.url);
const manifest = {};
const sites = (await readdir("apps")).filter((name) => name.startsWith("example-")).sort();
for (const site of sites) {
  const root = join("apps", site, "public");
  const files = await readdir(root, { recursive: true, withFileTypes: true });
  for (const entry of files.filter((f) => f.isFile())) {
    const path = join(entry.parentPath, entry.name);
    const bytes = await readFile(path);
    const data = path.endsWith(".html")
      ? bytes
          .toString("utf8")
          .replace(/(<meta name="generator" content="Girk )[^"]+(")/g, "$1VERSION$2")
      : bytes;
    manifest[path.replaceAll("\\", "/")] = createHash("sha256").update(data).digest("hex");
  }
}
const ordered = Object.fromEntries(
  Object.keys(manifest)
    .sort()
    .map((k) => [k, manifest[k]]),
);
if (process.argv.includes("--update")) {
  await writeFile(reference, JSON.stringify(ordered, null, 2) + "\n");
} else {
  assert.deepEqual(
    ordered,
    JSON.parse(await readFile(reference, "utf8")),
    "Example output differs. Review changes before updating scripts/example-output.json.",
  );
}
console.log(`Checked ${Object.keys(ordered).length} generated files across ${sites.length} sites`);
