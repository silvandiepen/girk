import { join, basename } from "node:path";
import { existsSync } from "node:fs";
import { cp } from "node:fs/promises";
import { blockLineSuccess } from "cli-block";
import { getFileTree } from "./files";
import { File, Payload } from "../types";
import { getSVGData } from "./svg";

export const getThumbnail = (file: File): string | null => {
  const thumb = file.meta.thumbnail || file.meta.thumb;
  const image = file.meta.image;
  const thumbnail = thumb || image || null;
  return thumbnail;
};

export const getSvgThumbnail = async (thumb: string): Promise<string> => {
  let svgData = "";
  if (thumb && thumb.endsWith(".svg")) {
    svgData = await getSVGData(thumb);
  }
  return svgData;
};

// Templates reference the original asset or an explicit thumbnail. Never resize
// every source into an unused .cache directory.
export const getMedia = async (payload: Payload): Promise<File[]> => {
  const mediaFiles: File[] = [];
  for (const folder of ["assets", "media"]) {
    const source = join(process.cwd(), folder);
    if (!existsSync(source)) continue;
    await cp(source, join(payload.settings.output, folder), { recursive: true });
    blockLineSuccess(`Copied ${folder} folder`);
    mediaFiles.push(
      ...(await getFileTree(source, [
        ".svg",
        ".png",
        ".jpg",
        ".jpeg",
        ".gif",
        ".webp",
        ".avif",
        ".mp3",
        ".wav",
        ".otf",
        ".ttf",
        ".woff",
        ".woff2",
      ])),
    );
  }
  return mediaFiles;
};

export const getLogo = async (payload: Payload, media: File[]): Promise<File | null> => {
  let logo: File;

  // Find Logo
  if (!payload.project.logo) {
    const logos = media.filter((l) => l.fileName.toLowerCase() === "logo");

    if (logos.length == 1) {
      logo = logos[0];
    } else if (logos.length > 1) {
      const svg = logos.find((l) => l.ext == ".svg");
      const png = logos.find((l) => l.ext == ".png");
      const jpg = logos.find((l) => l.ext == ".jpg");
      const gif = logos.find((l) => l.ext == ".gif");
      logo = svg || png || jpg || gif;
    }
    if (logo) {
      blockLineSuccess(`found logo ${logo.relativePath}`);
    }
  } else {
    const logoFile = media.find((m) => m.relativePath.includes(payload.project.logo));

    if (logoFile) {
      logo = logoFile;

      blockLineSuccess(`loaded logo ${payload.project.logo}`);
    }
  }

  if (logo && logo.ext == ".svg") {
    logo.data = await getSVGData(logo.relativePath);
  }

  return logo;
};

const toArray = (value: string | string[]): string[] => {
  if (typeof value !== "string") return value;
  return [value];
};

export const assetFolder = (): string => {
  const exists = existsSync(join(process.cwd(), "media"));
  return exists ? "media" : "assets";
};

export const copyToAssets = async (payload: Payload): Promise<void> => {
  const copyFiles = payload.project.copyFiles;

  if (!copyFiles) return;

  const folder = assetFolder();
  for (const file of toArray(copyFiles)) {
    await cp(join(process.cwd(), file), join(payload.settings.output, folder, basename(file)), {
      recursive: true,
    });
    blockLineSuccess(`${file} copied to ${folder}/${basename(file)}`);
  }
};
