import { mkdtemp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { it, expect } from "vitest";
import type { Payload } from "../types";
import { getMedia, copyToAssets } from "./media";
import { getFiles, makeLink } from "./files";

it("indexes both media folders, awaits copies and skips previous build output", async () => {
  const cwd = process.cwd();
  const root = await mkdtemp(join(tmpdir(), "girk-media-"));
  const output = join(root, "output");
  const payload = { project: { copyFiles: "notes.md" }, settings: { output } } as Payload;
  try {
    process.chdir(root);
    await mkdir("assets");
    await mkdir("media");
    await writeFile("assets/logo.svg", "<svg/>");
    await writeFile("media/icon.svg", "<svg/>");
    await writeFile("notes.md", "# Notes");
    const files = await getMedia(payload);
    expect(files.map((f) => f.fileName)).toEqual(["logo", "icon"]);
    await copyToAssets(payload);
    expect(await readFile(join(output, "media/notes.md"), "utf8")).toBe("# Notes");
    expect((await getFiles(root, ".md", output)).map((f) => f.fileName)).toEqual(["notes"]);
    payload.project.copyFiles = "not-found.md";
    await expect(copyToAssets(payload)).rejects.toMatchObject({ code: "ENOENT" });
  } finally {
    process.chdir(cwd);
    await rm(root, { recursive: true, force: true });
  }
});

it("renames README files without rewriting a directory or slug", () => {
  expect(makeLink("/readme-guide/my-readme.md")).toBe("/readme-guide/my-readme/index.html");
  expect(makeLink("/readme-guide/README:nl.md")).toBe("/nl/readme-guide/index.html");
});
