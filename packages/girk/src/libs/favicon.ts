import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Payload } from "@/types";
import { assetFolder } from "@/libs/media";

export const generateFavicon = async (payload: Payload): Promise<Payload> => {
  const folder = assetFolder();
  const asset = (name: string) => {
    const path = `${folder}/${name}`;
    return existsSync(path) ? path : "";
  };
  const input = asset("favicon.png") || asset("logo.png");
  const favicons = { default: "", dark: "", light: "" };
  if (input) {
    // Only PNG projects need the image decoder. A favicon-only build cannot
    // provide the Android and Windows files referenced by the full manifests.
    const { default: iconator } = await import("iconator");
    await iconator({
      input,
      output: join(payload.settings.output, "assets", "favicon"),
      logging: ["silent"],
      sets: ["favicons"],
      meta: ["none"],
    });
    favicons.default = "assets/favicon/favicon.ico";
  } else {
    favicons.default = asset("icon.svg");
    favicons.light = asset("icon-light.svg");
    favicons.dark = asset("icon-dark.svg");
  }
  return { ...payload, favicons };
};
