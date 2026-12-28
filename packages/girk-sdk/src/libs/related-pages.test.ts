import { describe, expect, it } from "vitest";

import { build } from "../build";
import type { File } from "../types";
import { makePath } from "./files";
import { getPageContext } from "./page-index";
import { renderEjs } from "./render";

const page = (name: string, options: Partial<File> = {}): File => ({
  id: "en-guide-" + name,
  name,
  fileName: name,
  path: "/guide/" + name + ".md",
  created: new Date("2025-01-01T00:00:00Z"),
  language: "en",
  parent: "guide",
  html: "<p>Example</p>",
  meta: {},
  ...options,
});

describe("related page indexing", () => {
  it("keeps the original order for ties and reuses prepared cards only inside one build", () => {
    const home = page("guide", { home: true });
    const first = page("first");
    const second = page("second");
    const third = page("third", { meta: { order: 1, color: "primary" } });
    const files = [
      home,
      first,
      second,
      page("-partial"),
      page("secret", { meta: { hide: "true" } }),
      page("other-section", { parent: "other" }),
      page("vertaling", { language: "nl" }),
      third,
    ];

    const context = getPageContext(files, first, makePath);
    expect(context.parentPage).toBe(home);
    expect(context.relatedPages.map((card) => card.name)).toEqual(["third", "second"]);
    const card = context.relatedPages[0];
    expect(card.link).toBe("/guide/third/index.html");
    expect(card.excerpt).toBe("Example");
    expect(card.meta.sectionStyle).toContain("var(--color-primary)");
    expect(third.meta).not.toHaveProperty("sectionStyle");
    expect(getPageContext(files, second, makePath).relatedPages[0]).toBe(card);

    const changed = { ...third, html: "<p>Updated</p>" };
    const fresh = getPageContext([home, first, changed], first, makePath);
    expect(fresh.relatedPages[0].excerpt).toBe("Updated");
    expect(getPageContext(files, home, makePath).relatedPages).toEqual([]);
    expect(getPageContext([first, second], first, makePath).relatedPages).toEqual([]);
  });

  it("preserves the first matching translation link and handles missing translations", () => {
    const first = page("first");
    const duplicate = { ...first, path: "/older.md" };
    const { byId } = getPageContext([first, duplicate], first, makePath);
    expect(byId.get(first.id)).toBe(first);
    expect(byId.get("nl-guide-first")).toBeUndefined();
  });

  it("isolates custom partials from the default markup cache", () => {
    const data = {
      meta: {},
      subtitle: "",
      content: "Page",
      showContentImage: false,
      relatedPages: [page("second", { title: "A & B", link: "/second/" })],
      parentPage: undefined,
      archives: [],
      tags: [],
    };
    const original = renderEjs(data, "content");
    expect(original).toContain('class="archive-card__title">A &amp; B</h3>');
    const custom = renderEjs(data, "content", { "related-card": "<li><%= item.name %></li>" });
    expect(custom).toContain("<li>second</li>");
    expect(renderEjs(data, "content")).toBe(original);
    expect(renderEjs({ ...data, relatedPages: [{ ...data.relatedPages[0] }] }, "content")).toBe(original);
  });

  it.each([
    [undefined, 2],
    [0, 0],
    ["1", 1],
    [-1, 2],
    ["bad", 2],
  ] as const)(
    "applies a project limit of %s after excluding the current page",
    async (limit, count) => {
      const result = await build({
        files: [
          { path: "/guide/README.md", content: "# Guide" },
          { path: "/guide/first.md", content: "# First" },
          { path: "/guide/second.md", content: "# Second" },
          { path: "/guide/third.md", content: "# Third" },
        ],
        config: limit === undefined ? {} : { project: { relatedPagesLimit: limit } },
      });
      const html = result.files
        .find((f) => f.path === "/guide/first/index.html")!
        .content.toString();
      const cards = Array.from(
        html.matchAll(/class="archive-card__link" href="([^"]+)"/g),
        (match) => match[1],
      );
      expect(cards).toEqual(
        ["/guide/second/index.html", "/guide/third/index.html"].slice(0, count),
      );
      expect(html.includes("More Pages")).toBe(count > 0);
    },
  );
});
