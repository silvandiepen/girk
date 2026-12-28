import { languageKeys } from "./data/language";
import { Social } from "./libs/socials";

export type Language = languageKeys;

export interface Arguments {
  [key: string]: any;
}

export interface Settings {
  output: string;
  languages: Language[];
  args: Arguments;
  config: Arguments;
}

export type ProjectScriptType = "text/javascript" | "module";

export interface ProjectScriptEntry {
  src: string;
  type: ProjectScriptType;
}

export type ProjectSearchSharding = "auto" | "language" | "section";
export type SearchScope = "project" | "archive" | "page";

export interface Project {
  logo?: string;
  title?: string;
  description?: string;
  ignore?: string[];
  style?: string;
  styleOverrule?: string;
  language?: Language;
  script?: string | string[] | ProjectScriptEntry[];
  scriptModule?: string | string[];
  groupTags?: boolean;
  relatedPagesLimit?: number | string;
  copyFiles?: string | string[];
  search?: boolean;
  searchSharding?: ProjectSearchSharding;
  searchBodyLimit?: number | string;
  searchScope?: SearchScope;
  noRobots?: boolean;
}

export interface Style {
  path?: string;
  sheet?: string;
  add?: string;
  page?: string;
  og?: string;
}

export interface GeneratorInfo {
  name: string;
  version: string;
}

export interface SearchDocument {
  id: string;
  title: string;
  link: string;
  excerpt: string;
  section: string;
  branch: string;
  language: Language;
}

export interface SearchContext {
  scope: SearchScope;
  pageId: string;
  branch: string;
}

export interface SearchManifestShard {
  id: string;
  language: Language;
  section: string;
  documents: number;
  path: string;
}

export interface SearchManifest {
  version: string;
  languages: Language[];
  shards: SearchManifestShard[];
}

export interface ResolvedIcon {
  svg?: string;
  src?: string;
  name?: string;
  provider?: "asset" | "inline" | "open-icon";
}

interface Favicons {
  default: string;
  light: string;
  dark: string;
}

export interface SearchShard {
  path: string;
  content: string;
}

export interface Payload extends Settings {
  input?: string;
  files: File[];
  media: File[];
  style?: Style;
  settings?: Settings;
  project?: Project;
  logo?: File;
  menu?: MenuItem[];
  archives?: File[];
  tags?: Tag[];
  socials: Social[];
  favicons?: Favicons;
  generator?: GeneratorInfo;
  // SDK-specific fields (populated during build, not written to disk)
  robots?: string;
  searchIndex?: Record<string, unknown>;
  searchShards?: SearchShard[];
  searchManifest?: SearchManifest;
  _sdkTagPages?: File[];
  _sdkStyleResult?: { style: Style; cssContent: string };
}
export interface Tag {
  name: string;
  link?: string;
  parent?: string;
  type: string;
}

export enum FileType {
  CONTENT = "content",
  TAG = "tag",
  ARCHIVE = "archive",
}

export enum ArchiveType {
  BLOG = "blog",
  SECTIONS = "sections",
  ARTICLES = "articles",
  COLLECTION = "collection",
}
export interface Archive {
  name: string;
  type: ArchiveType;
  children: File[];
}

export interface File {
  id: string;
  name: string;
  fileName: string;
  path: string;
  created: Date;
  language: Language;
  home?: boolean;
  title?: string;
  relativePath?: string;
  parent?: string;
  archives?: Archive[];
  ext?: string;
  date?: Date;
  data?: string;
  html?: string;
  excerpt?: string;
  meta?: Meta;
  link?: string;
  type?: FileType;
  thumbnail?: string;
  thumbnailSvg?: string;
  icon?: ResolvedIcon;
}
export interface MenuItem {
  id: string;
  name: string;
  link: string;
  active: boolean;
  language: Language;
  icon?: ResolvedIcon;
  current?: boolean;
  isParent?: boolean;
  children?: MenuItem[];
  order?: number;
}

export interface LanguageMenuItem {
  code: string;
  name: string;
  title: string;
  link: string;
  active: boolean;
}

export interface Meta {
  [x: string]: any;
}
export interface MarkdownData {
  meta?: Meta;
  document?: string;
}

export interface buildHtmlArgs {
  menu: MenuItem[];
  style: Style;
  project: Project;
  generator?: GeneratorInfo;
  media: File[];
  logo: File;
  archives?: File[];
  contentOnly: boolean;
  tags?: Tag[];
  subtitle: string;
  thumbnail?: string | null;
  meta?: Meta;
  showContentImage?: boolean;
  favicons: Favicons;
  homeLink: string;
  langMenu: LanguageMenuItem[];
  language: Language;
  components: string[];
  socials: Social[];
  relatedPages?: File[];
  parentPage?: File;
  searchContext?: SearchContext;
  config: Settings["config"];
  has: {
    table: boolean;
    header: boolean;
    urlToken: boolean;
    colors: boolean;
    languages: boolean;
    math: boolean;
    diagrams: boolean;
    search: boolean;
  };
}
interface PageCss {
  data: string;
  file: string;
}
interface PageHtml {
  data: string;
  file: string;
}

export interface Page {
  dir: string;
  css: PageCss;
  html: PageHtml;
  link: string;
  name: string;
  title: string;
}

export interface Dirent {
  name: string;
  [index: string]: any;
}

// SDK-specific types

export interface GirkInputFile {
  path: string;
  content: string;
  created?: Date;
}

// Keep the Node Buffer contract while allowing non-Node SDK consumers to
// typecheck without importing Node globals into their browser or Worker app.
type AssetBytes = typeof globalThis extends { Buffer: new (...args: never[]) => infer Bytes }
  ? Bytes
  : Uint8Array;

export interface GirkInputAsset {
  path: string;
  content: string | AssetBytes;
  contentType?: string;
}

export interface GirkBuildInput {
  files: GirkInputFile[];
  media?: GirkInputAsset[];
  assets?: GirkInputAsset[];
  config?: Record<string, unknown>;
  languages?: string[];
}

export interface GirkOutputFile {
  path: string;
  content: string | AssetBytes;
  contentType: string;
}

export interface GirkOutputPage {
  title: string;
  path: string;
  language: string;
}

export interface GirkBuildResult {
  files: GirkOutputFile[];
  pages: GirkOutputPage[];
  project: Project;
  languages: string[];
}
