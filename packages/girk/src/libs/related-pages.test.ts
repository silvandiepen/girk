import { expect, it } from "vitest";
import { buildPage } from "./page";
import type { File, Payload } from "../types";

it("applies the CLI card limit without changing alternate language URLs", async () => {
  const child = (name: string, language: "en" | "nl" = "en"): File => ({
    id: language + "-guide-" + name,
    name,
    title: name,
    fileName: name,
    path: process.cwd() + "/guide/" + name + (language === "nl" ? ":nl" : "") + ".md",
    parent: "guide",
    created: new Date("2025-01-01T00:00:00Z"),
    language,
    html: "<p>Example</p>",
    meta: {},
  });
  const current = child("first");
  const settings = { output: "/site", languages: [], config: {}, args: {} };
  const payload: Payload = {
    ...settings,
    settings,
    files: [
      { ...child("guide"), home: true },
      current,
      child("first", "nl"),
      child("second"),
      child("third"),
    ],
    languages: ["en", "nl"],
    media: [],
    socials: [],
    project: { title: "Example", relatedPagesLimit: 1 },
    style: { path: "/style/app.css" },
    generator: { name: "Girk", version: "test" },
  };

  const { html } = await buildPage(payload, current);
  expect(html.data).toContain('class="archive-card__link" href="/guide/second/index.html"');
  expect(html.data).not.toContain('class="archive-card__link" href="/guide/third/index.html"');
  expect(html.data).toContain('href="/nl/guide/first/index.html"');
});
