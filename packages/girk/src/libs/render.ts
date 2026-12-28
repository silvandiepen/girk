import { templates, scripts } from "girk-sdk/templates";
import { cacheRelatedCards } from "girk-sdk/page-index";

/**
 * HTML-escape a string.
 */
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Compile an EJS template into a reusable function.
 */
function compile(template: string): (data: Record<string, unknown>) => string {
  const body: string[] = ["var __out = [];"];
  let cursor = 0;

  while (cursor < template.length) {
    const tagStart = template.indexOf("<%", cursor);

    if (tagStart === -1) {
      if (cursor < template.length) {
        body.push(`__out.push(${JSON.stringify(template.slice(cursor))});`);
      }
      break;
    }

    if (tagStart > cursor) {
      body.push(`__out.push(${JSON.stringify(template.slice(cursor, tagStart))});`);
    }

    const tagEnd = template.indexOf("%>", tagStart + 2);
    if (tagEnd === -1) throw new Error("Unclosed EJS tag in template");

    const inner = template.slice(tagStart + 2, tagEnd);

    if (inner.startsWith("%")) {
      body.push(`__out.push("<%");`);
    } else if (inner.startsWith("=")) {
      body.push(`__out.push(__escape(String(${inner.slice(1).trim()})));`);
    } else if (inner.startsWith("-")) {
      body.push(`__out.push(String(${inner.slice(1).trim()}));`);
    } else {
      body.push(inner);
    }

    cursor = tagEnd + 2;
  }

  body.push("return __out.join('');");
  const fnBody = `with(__data) { ${body.join("\n")} }`;
  const fn = new Function("__data", fnBody);

  return (data: Record<string, unknown>) => fn({ ...data, __escape: escapeHtml });
}

const cache = new Map<string, { source: string; render: ReturnType<typeof compile> }>();

function getCompiled(name: string, source: string) {
  const cached = cache.get(name);
  if (cached?.source === source) return cached.render;
  const render = compile(source);
  cache.set(name, { source, render });
  return render;
}

/**
 * Format a date using Intl.DateTimeFormat.
 */
function formatDate(value: string | Date, format?: string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (isNaN(d.getTime())) return String(value);

  if (format === "time") {
    return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  }
  if (format === "year") {
    return String(d.getFullYear());
  }
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

/**
 * Render an icon (svg or img) as an HTML string.
 */
function renderIcon(
  icon: { svg?: string; src?: string } | undefined,
  wrapperClass = "icon",
  assetClass = "icon__asset"
): string {
  if (!icon) return "";
  let out = `<span class="${wrapperClass}" aria-hidden="true">`;
  if (icon.svg) {
    out += `<span class="${assetClass}">${icon.svg}</span>`;
  } else if (icon.src) {
    out += `<img class="${assetClass}" src="${icon.src}" alt="">`;
  }
  out += "</span>";
  return out;
}

type PartialRenderer = (data: Record<string, unknown>) => string;

function buildPartials(allTemplates: Record<string, string>) {
  const partials: Record<string, PartialRenderer> = {};
  for (const [name, source] of Object.entries(allTemplates)) {
    if (name === "page") continue;
    partials[name] = (data) =>
      getCompiled(name, source)({ ...data, data, partials, scripts, formatDate, renderIcon });
  }
  return partials;
}

const defaultPartials = buildPartials(templates);
defaultPartials["related-card"] = cacheRelatedCards(defaultPartials["related-card"]);

/**
 * Render a full page using EJS templates.
 */
export function renderEjs(
  data: Record<string, unknown>,
  templateName = "page",
  customTemplates?: Record<string, string>
): string {
  const allTemplates = customTemplates ? { ...templates, ...customTemplates } : templates;
  const source = allTemplates[templateName];

  if (!source) throw new Error(`Template "${templateName}" not found`);

  const partials = customTemplates ? buildPartials(allTemplates) : defaultPartials;

  const enhancedData = { ...data, data, partials, scripts, formatDate, renderIcon };
  return getCompiled(templateName, source)(enhancedData);
}
