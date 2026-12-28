// Normalize GirkBuildInput to internal Payload
// Converts flat SDK input into the rich internal File objects

import { extname, basename, resolve } from "@/libs/path-utils";
import { fileId, isHomePath } from "@/libs/files";
import { getLangFromFilename } from "@/libs/language";
import { toHtml } from "@/libs/markdown";
import { prepareDataFiles } from "@/libs/data";
import { fileTitle, flattenObject } from "@/libs/helpers";
import { isIgnoredPath } from "@/libs/project-paths";
import { getProjectData } from "@/libs/project";
import { resolveFileIcons } from "@/libs/icon";
import { getThumbnail, getSvgThumbnail } from "@/libs/media";
import { GirkBuildInput, File, Payload, Settings, FileType } from "@/types";
import { languageKeys } from "@/data/language";

/**
 * Parse a virtual path into file metadata.
 * e.g. "/blog/post:nl.md" → { fileName: "post", name: "post", language: "nl", parent: "blog", ext: ".md" }
 */
const parseVirtualPath = (path: string) => {
  const extension = extname(path);
  const rawFileName = basename(path, extension);
  const lang = rawFileName.indexOf(":") > 0 ? getLangFromFilename(rawFileName) : "en";
  const fileName = rawFileName.split(":")[0];
  const name = (
    fileName.toLowerCase() === "index" || fileName.toLowerCase() === "readme"
      ? path.split("/").filter(Boolean).slice(-2, -1)[0] || fileName
      : fileName
  ).toLowerCase();

  const pathSegments = path.split("/").filter(Boolean);
  // parent is the directory name (second to last segment, or empty for root)
  const parent =
    pathSegments.length > 1 ? pathSegments[pathSegments.length - 2].toLowerCase() : undefined;

  const relativePath = path;

  return {
    id: fileId(relativePath),
    fileName,
    name,
    relativePath,
    path,
    ext: extension,
    language: lang,
    parent,
  };
};

/**
 * Resolve local Markdown imports from the caller's virtual filesystem.
 * A new index per build prevents content leaking between sites.
 */
const getImports = (input: GirkBuildInput, files: File[]): Map<string, string> => {
  const imports = new Map<string, string>();
  for (const assets of [input.media, input.assets]) {
    for (const asset of assets ?? []) {
      if (typeof asset.content === "string") {
        imports.set(resolve(asset.path), asset.content);
      }
    }
  }
  for (const file of files) imports.set(resolve(file.path), file.data ?? "");
  return imports;
};

/**
 * Normalize GirkBuildInput into an internal Payload object.
 */
export const normalize = async (input: GirkBuildInput, version: string): Promise<Payload> => {
  const sourceFiles = input.files.map(({ path, content, created }) => ({
    ...parseVirtualPath(resolve(path)),
    created: created ?? new Date(),
    data: content,
    type: FileType.CONTENT,
  }));
  const files = await prepareDataFiles(sourceFiles);
  const imports = getImports(input, files);
  for (const file of files) {
    const rendered = await toHtml(file.data ?? "", file.path, imports);
    file.html = rendered.document;
    file.meta = rendered.meta;
    // Keep the original path for resolving imports, then publish from the
    // site root when a project stores its Markdown in a top-level src folder.
    if (file.path.startsWith("/src/")) {
      Object.assign(file, parseVirtualPath(file.path.slice("/src".length)));
    }
    file.home = isHomePath(file.path);
    file.title = String(file.meta?.title || fileTitle(file));
  }

  // Project settings can appear in any Markdown file. Resolve them before
  // dropping ignored files, but avoid thumbnail and icon work for those files.
  const config = flattenObject(input.config ?? {});
  const project = await getProjectData(files, config);
  const visible = project.ignore
    ? files.filter((file) => !isIgnoredPath(file.path, project.ignore))
    : files;
  const resolvedFiles = await resolveFileIcons(visible);
  for (const file of resolvedFiles) {
    file.thumbnail = getThumbnail(file);
    file.thumbnailSvg = file.thumbnail ? await getSvgThumbnail(file.thumbnail) : "";
  }
  const languages = input.languages
    ? ([...input.languages] as languageKeys[])
    : [...new Set(resolvedFiles.map((file) => file.language))];

  // Build settings
  const settings: Settings = {
    output: "/virtual-output", // SDK doesn't write to disk, but some code references this
    languages,
    args: {},
    config,
  };

  // Build media from input assets
  const media: File[] = (input.media || []).map((asset) => {
    const parsed = parseVirtualPath(asset.path);
    return {
      id: parsed.id,
      fileName: parsed.fileName,
      name: parsed.name,
      path: asset.path,
      relativePath: asset.path,
      ext: parsed.ext,
      language: parsed.language,
      created: new Date(),
      data: typeof asset.content === "string" ? asset.content : undefined,
    };
  });

  return {
    output: settings.output,
    languages,
    args: {},
    config,
    files: resolvedFiles,
    media,
    socials: [],
    settings,
    project,
    generator: {
      name: "Girk",
      version,
    },
  };
};
