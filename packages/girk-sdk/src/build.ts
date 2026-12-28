// SDK build pipeline. Keep all generated output in memory.
import packageInfo from "../package.json" with { type: "json" };
import { normalize } from "./normalize";
import { processPartials } from "@/libs/partials";
import { generateSocials } from "@/libs/socials";
import { generateTags, createTagPages } from "@/libs/tags";
import { generateArchives, isSectionsArchiveChild } from "@/libs/archives";
import { generateMenu } from "@/libs/menu";
import { generateStyles } from "@/libs/buildStyle/style";
import { buildSearchIndex } from "@/libs/search";
import { buildPage } from "@/libs/page";
import { generateRobots } from "@/libs/robots";
import type {
  GirkBuildInput,
  GirkBuildResult,
  GirkOutputFile,
  GirkOutputPage,
  File,
} from "@/types";

/**
 * Build a static site from in-memory input without accessing the filesystem.
 */
export const build = async (input: GirkBuildInput): Promise<GirkBuildResult> => {
  const outputFiles: GirkOutputFile[] = [];
  const pages: GirkOutputPage[] = [];

  let payload = await normalize(input, packageInfo.version);
  payload = await processPartials(payload);
  payload = await generateSocials(payload);
  payload = await generateTags(payload);
  payload = await generateArchives(payload);
  payload = await generateMenu(payload);
  payload = await generateStyles(payload);

  const searchResult = await buildSearchIndex(payload);
  payload = searchResult.payload;
  outputFiles.push(...searchResult.files);

  // Both content and generated tag files need the full HTML document template.
  const renderPage = async (file: File) => {
    const page = await buildPage(payload, file);
    outputFiles.push({
      path: page.link,
      content: page.html.data,
      contentType: "text/html",
    });
    pages.push({
      title: page.title || page.name,
      path: page.link,
      language: file.language,
    });
  };

  for (const file of payload.files) {
    if (!file.name.startsWith("-") && !isSectionsArchiveChild(file, payload.files)) {
      await renderPage(file);
    }
  }

  payload = await createTagPages(payload);
  for (const tag of payload._sdkTagPages ?? []) {
    await renderPage(tag);
  }

  if (payload._sdkStyleResult?.cssContent) {
    outputFiles.push({
      path: "/style/app.css",
      content: payload._sdkStyleResult.cssContent,
      contentType: "text/css",
    });
  }

  payload = generateRobots(payload);
  if (payload.robots) {
    outputFiles.push({
      path: "/robots.txt",
      content: payload.robots,
      contentType: "text/plain",
    });
  }

  // Template File.data only holds text. Preserve the original asset bytes,
  // including empty strings and zero-length buffers, without decoding them.
  for (const assets of [input.media, input.assets]) {
    for (const { path, content, contentType } of assets ?? []) {
      outputFiles.push({
        path,
        content,
        contentType: contentType ?? "application/octet-stream",
      });
    }
  }

  return {
    files: outputFiles,
    pages,
    project: payload.project || {},
    languages: payload.languages || [],
  };
};
