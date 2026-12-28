// Test what consumers install, outside the workspace and its hoisted dependencies.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const cwd = await mkdtemp(join(tmpdir(), "girk-consumer-"));
const run = (args) => execFileSync(process.execPath, args, { cwd, encoding: "utf8" });
try {
  const tarballs = ["girk-sdk", "girky"].map((name) => {
    const raw = execFileSync("npm", ["pack", "-w", name, "--json", "--pack-destination", cwd], {
      encoding: "utf8",
    });
    const [pkg] = JSON.parse(raw);
    assert(pkg.files.some(({ path }) => path === "dist/index.js"));
    return join(cwd, pkg.filename);
  });
  await writeFile(join(cwd, "package.json"), '{"private":true}');
  execFileSync("npm", ["install", "--no-audit", "--no-fund", "--prefer-offline", ...tarballs], {
    cwd,
    stdio: "inherit",
  });
  run([
    "--input-type=module",
    "-e",
    `
    import assert from "node:assert/strict";
    import { build } from "girk-sdk";
    import { build as reExport } from "girky/sdk";
    import { build as buildOnDisk } from "girky";
    assert.equal(typeof buildOnDisk, "function");
    assert.equal(build, reExport);
    const result = await build({
      files: [{ path: "/index.md", content: "# Packed site" }],
      media: [{ path: "/logo.png", content: Buffer.from([0, 255]), contentType: "image/png" }]
    });
    assert.equal(result.pages[0].language, "en");
    assert(result.files.find(f => f.path === "/index.html").content.includes("Packed site"));
    assert.deepEqual(result.files.find(f => f.path === "/logo.png").content, Buffer.from([0, 255]));
  `,
  ]);
  run([
    "-e",
    'require("node:assert/strict").equal(require("girky/sdk").build, require("girk-sdk").build)',
  ]);
  assert(!(await readdir(cwd)).includes("public"), "Importing girky should not build a site");
  await writeFile(join(cwd, "README.md"), "# Hello from npm");
  await mkdir(join(cwd, "assets"));
  const png =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  await writeFile(join(cwd, "assets/favicon.png"), Buffer.from(png, "base64"));
  const bin = join(cwd, "node_modules/.bin");
  run([join(bin, "girk")]);
  const html = await readFile(join(cwd, "public/index.html"), "utf8");
  assert.match(html, /Hello from npm/);
  assert.match(html, /assets\/favicon\/favicon\.ico/);
  assert.deepEqual((await readdir(join(cwd, "public/assets/favicon"))).sort(), [
    "favicon-16x16.png",
    "favicon-32x32.png",
    "favicon-48x48.png",
    "favicon.ico",
  ]);
  await writeFile(join(cwd, "girk.config.json"), "{");
  const bad = spawnSync(process.execPath, [join(bin, "gieter")], { cwd, encoding: "utf8" });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Girk build failed/);
  console.log("Installed packages passed ESM, CommonJS, SDK and CLI checks.");
} finally {
  await rm(cwd, { recursive: true, force: true });
}
