import type { File } from "../types";
import { getExcerpt, isHidden } from "./helpers";
import { buildSectionStyle } from "./section-style";

interface Section {
  homes: File[];
  children: File[];
  cards?: File[];
}

interface PageIndex {
  byId: Map<string, File>;
  sections: Map<string, Section>;
}

// Both pipelines finalize the files array before rendering. Key by that array
// so overlapping SDK builds never share a site's navigation or keep it alive.
const indexes = new WeakMap<File[], PageIndex>();

const sectionKey = (file: File, parent = file.parent) => JSON.stringify([file.language, parent]);

const getIndex = (files: File[]): PageIndex => {
  const cached = indexes.get(files);
  if (cached) return cached;

  const byId = new Map<string, File>();
  const sections = new Map<string, Section>();
  for (const file of files) {
    // Keep the first match, just like Array.find for translation links.
    if (!byId.has(file.id)) byId.set(file.id, file);
    if (!file.home && (file.name.startsWith("-") || isHidden(file.meta))) continue;

    const key = sectionKey(file, file.home ? file.name : file.parent);
    const section = sections.get(key) ?? { homes: [], children: [] };
    if (file.home) section.homes.push(file);
    else section.children.push(file);
    sections.set(key, section);
  }

  const index = { byId, sections };
  indexes.set(files, index);
  return index;
};

const cardLimit = (value?: string | number): number => {
  const limit = typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value) : value;
  return typeof limit === "number" && Number.isSafeInteger(limit) && limit >= 0 ? limit : Infinity;
};

/** The CLI resolves disk paths, while the SDK resolves virtual paths. */
export const getPageContext = (
  files: File[],
  file: File,
  makePath: (candidate: File) => string,
  relatedPagesLimit?: number | string,
): { byId: ReadonlyMap<string, File>; parentPage?: File; relatedPages: File[] } => {
  const { byId, sections } = getIndex(files);
  const section = sections.get(sectionKey(file));
  const parentPage = section?.homes.find((home) => home.id !== file.id);
  const relatedPages: File[] = [];
  const limit = cardLimit(relatedPagesLimit);

  if (!file.home && parentPage && limit > 0) {
    // Enrich and sort once per section, then exclude the current page before
    // counting cards. A small limit need not walk the full sibling list.
    section.cards ??= section.children
      .map((candidate): File => ({
        ...candidate,
        link: makePath(candidate),
        excerpt: getExcerpt(candidate),
        meta: {
          ...candidate.meta,
          sectionStyle: buildSectionStyle(candidate.meta),
        },
      }))
      .sort((a, b) => (a.meta?.order || 999) - (b.meta?.order || 999));

    for (const card of section.cards) {
      if (card.id === file.id) continue;
      relatedPages.push(card);
      if (relatedPages.length === limit) break;
    }
  }

  return { byId, parentPage, relatedPages };
};

/** Cache only the built-in card partial. Each build owns its own card objects. */
export function cacheRelatedCards(render: (data: { item: object }) => string) {
  const cards = new WeakMap<object, string>();
  return ({ item }: { item: object }) => {
    let html = cards.get(item);
    if (html === undefined) {
      html = render({ item });
      cards.set(item, html);
    }
    return html;
  };
}
