import assert from "node:assert/strict";
import { build } from "girk-sdk";
import { performance } from "node:perf_hooks";
import { Buffer } from "node:buffer";

function site(n, limit) {
  return {
    files: Array.from({ length: n + 1 }, (_, i) => ({
      path: i ? "/guide/part-" + i + ".md" : "/guide/README.md",
      content:
        "# Part " +
        i +
        "\n\nA **short** example with a [link](/guide/) and code.\n\n## Details\n\nRead the documentation for section " +
        i +
        ".",
      created: new Date("2025-01-01T00:00:00Z"),
    })),
    config: limit === undefined ? {} : { project: { relatedPagesLimit: limit } },
  };
}

await build(site(8));
for (const [n, limit] of [[20], [200], [200, 6]]) {
  const times = [];
  let bytes;
  for (let i = 0; i < 5; i++) {
    const input = site(n, limit);
    const start = performance.now();
    const output = await build(input);
    times.push(Math.round(performance.now() - start));
    assert.equal(output.pages.length, n + 1);
    const html = output.files.find((f) => f.path === "/guide/part-1/index.html").content;
    assert.equal((html.match(/class="archive-card__link"/g) || []).length, limit ?? n - 1);
    bytes = output.files.reduce((total, f) => total + Buffer.byteLength(f.content), 0);
  }
  const median = [...times].sort((a, b) => a - b)[2];
  console.log({ pages: n + 1, limit: limit ?? "all", bytes, times, medianMs: median });
}
