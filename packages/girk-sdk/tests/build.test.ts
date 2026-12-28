import packageInfo from "../package.json" with { type: "json" };
import { describe, it, expect } from "vitest";
import { build } from "../src/build";
import type { GirkBuildInput } from "../src/types";

describe("SDK build", () => {
  it("should compile without errors", async () => {
    const input: GirkBuildInput = {
      files: [
        {
          path: "/index.md",
          content: "# Hello World\n\nThis is a test page.",
        },
      ],
    };

    const result = await build(input);

    expect(result).toBeDefined();
    expect(result.files).toBeInstanceOf(Array);
    expect(result.pages).toBeInstanceOf(Array);
    expect(result.languages).toContain("en");
  });

  it("should produce HTML output files", async () => {
    const input: GirkBuildInput = {
      files: [
        {
          path: "/index.md",
          content: "# Hello World\n\nThis is a test page.",
        },
      ],
    };

    const result = await build(input);

    const htmlFiles = result.files.filter((f) => f.contentType === "text/html");
    expect(htmlFiles.length).toBeGreaterThan(0);
  });

  it("should produce CSS output", async () => {
    const input: GirkBuildInput = {
      files: [
        {
          path: "/index.md",
          content: "# Hello World",
        },
      ],
    };

    const result = await build(input);

    const cssFiles = result.files.filter((f) => f.contentType === "text/css");
    expect(cssFiles.length).toBeGreaterThan(0);
  });
});

describe("SDK output contract", () => {
  it("keeps page languages, translated routes and search metadata together", async () => {
    const result = await build({
      files: [
        { path: "/index.md", content: "# Hello" },
        { path: "/index:nl.md", content: "# Hoi" },
        { path: "/guide/article:nl.md", content: "# Hoofdstuk" },
      ],
      config: { projectSearch: true },
    });

    expect(result.pages).toEqual([
      { path: "/index.html", title: "Hello", language: "en" },
      { path: "/nl/index.html", title: "Hoi", language: "nl" },
      { path: "/nl/guide/article/index.html", title: "Hoofdstuk", language: "nl" },
    ]);
    const files = new Map(result.files.map((file) => [file.path, file]));
    for (const { path, language } of result.pages) {
      const html = files.get(path);
      expect(html?.contentType).toBe("text/html");
      expect(html?.content).toContain(`<html lang="${language}">`);
      expect(html?.content).toContain(`content="Girk ${packageInfo.version}"`);
    }
    const manifest = JSON.parse(String(files.get("/assets/search/manifest.json")?.content));
    expect(manifest.languages).toEqual(["en", "nl"]);
    expect(manifest.version).toBe(packageInfo.version);
    expect(manifest.shards.map((shard) => shard.language)).toEqual(["en", "nl"]);
    for (const shard of manifest.shards) {
      expect(files.get(shard.path)?.contentType).toBe("application/json");
    }
  });

  it("preserves binary and text assets, including empty content and MIME types", async () => {
    const media = [
      {
        path: "/art.png",
        content: Buffer.from([137, 80, 78, 71, 0, 255]),
        contentType: "image/png",
      },
      { path: "/empty.svg", content: "", contentType: "image/svg+xml" },
    ];
    const assets = [
      { path: "/app.css", content: "body{}", contentType: "text/css" },
      { path: "/blank", content: Buffer.alloc(0) },
    ];
    const { files } = await build({
      files: [{ path: "/index.md", content: "# Home" }],
      assets,
      media,
    });
    expect(files.slice(-4)).toEqual([
      ...media,
      assets[0],
      { ...assets[1], contentType: "application/octet-stream" },
    ]);
  });

  it("uses project settings from Markdown over config without splitting prose at commas", async () => {
    const { project, files } = await build({
      files: [
        {
          path: "/index.md",
          content:
            "---\nprojectTitle: Cooking, with Sil\nprojectCopyFiles: CNAME, _headers\n---\n# Recipes",
        },
      ],
      config: {
        project: {
          title: "Defaults",
          description: "Spice mixes, sauces and dishes",
          script: "/app.js",
          scriptModule: "/component.js, /other.js",
          noRobots: true,
        },
      },
    });
    expect(project).toMatchObject({
      title: "Cooking, with Sil",
      description: "Spice mixes, sauces and dishes",
      copyFiles: ["CNAME", "_headers"],
      script: [
        { src: "/app.js", type: "text/javascript" },
        { src: "/component.js", type: "module" },
        { src: "/other.js", type: "module" },
      ],
    });
    expect(files.find((file) => file.path === "/index.html")?.content).toContain(
      'src="/component.js" type="module"',
    );
    expect(files.some((file) => file.path === "/robots.txt")).toBe(false);
  });

  it("resolves relative imports from the current build and renders full tag pages", async () => {
    const site = (name: string) =>
      build({
        files: [
          {
            path: "/guide/index.md",
            content: "---\nimport: ./-intro.md\ntags: guide\n---\n# Guide\n\n[import:../quote.txt]",
          },
          { path: "/guide/-intro.md", content: `Welcome to ${name}` },
        ],
        assets: [{ path: "/quote.txt", content: `More about ${name}`, contentType: "text/plain" }],
      });

    const [first, second] = await Promise.all([site("First"), site("Second")]);
    for (const [result, name] of [
      [first, "First"],
      [second, "Second"],
    ] as const) {
      expect(result.pages.map((page) => page.path)).toEqual([
        "/guide/index.html",
        "/tag/guide/index.html",
      ]);
      const guide = result.files.find((file) => file.path === "/guide/index.html");
      expect(guide?.content).toContain(`Welcome to ${name}`);
      expect(guide?.content).toContain(`More about ${name}`);
      const tag = result.files.find((file) => file.path === "/tag/guide/index.html");
      expect(tag?.content).toMatch(/^<!DOCTYPE html>/i);
      expect(tag?.content).toContain("#guide");
      expect(tag?.content).toContain('class="archive-card__link" href="/guide/index.html"');
      expect(tag?.content).not.toContain('href="undefined"');
    }
  });

  it("strips only a leading src directory and ignores whole site path segments", async () => {
    const result = await build({
      files: [
        { path: "/src/index.md", content: "# Hello" },
        { path: "/src/drafts/a.md", content: "# Draft" },
        { path: "/src/notes:nl.md", content: "# Notities" },
        { path: "/src/docs/private/a.md", content: "# Secret" },
        { path: "/src/docs/privately.md", content: "# Public" },
        { path: "/docs/src/handbook.md", content: "# Handbook" },
        { path: "/bank-drafts.md", content: "# Bank Drafts" },
      ],
      config: { projectIgnore: "Drafts, notes, docs/private" },
    });

    expect(result.pages.map((page) => page.path)).toEqual([
      "/index.html",
      "/docs/privately/index.html",
      "/docs/src/handbook/index.html",
      "/bank-drafts/index.html",
    ]);
  });
});
