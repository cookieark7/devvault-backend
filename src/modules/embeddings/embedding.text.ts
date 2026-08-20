// Per-resource text builders: turn a DB row into the text we embed, and into a
// short preview shown in search results. Rows are typed loosely on purpose so
// this module stays decoupled from each resource's Prisma select shape.

export type ResourceType =
  | 'SNIPPET'
  | 'BOOKMARK'
  | 'NOTE'
  | 'COMMAND'
  | 'PROMPT'
  | 'PROJECT_DOC';

export const RESOURCE_TYPES: ResourceType[] = [
  'SNIPPET',
  'BOOKMARK',
  'NOTE',
  'COMMAND',
  'PROMPT',
  'PROJECT_DOC',
];

// Lowercase keys used by the frontend SearchResult.type union.
export const FE_TYPE: Record<ResourceType, string> = {
  SNIPPET: 'snippet',
  BOOKMARK: 'bookmark',
  NOTE: 'note',
  COMMAND: 'command',
  PROMPT: 'prompt',
  PROJECT_DOC: 'project_doc',
};

type Row = Record<string, any>;

const MAX_CHARS = 8000;
const PREVIEW_CHARS = 160;

const clip = (value: string): string => (value.length > MAX_CHARS ? value.slice(0, MAX_CHARS) : value);

const join = (...parts: Array<string | null | undefined>): string =>
  clip(parts.map((p) => (p ?? '').toString().trim()).filter(Boolean).join('\n\n'));

const preview = (value: string | null | undefined): string =>
  (value ?? '').toString().replace(/\s+/g, ' ').trim().slice(0, PREVIEW_CHARS);

export const buildText: Record<ResourceType, (row: Row) => string> = {
  SNIPPET: (r) => join(r.title, r.description, r.language, r.code),
  BOOKMARK: (r) => join(r.title, r.description, r.url),
  NOTE: (r) => join(r.title, r.content),
  COMMAND: (r) => join(r.title, r.description, r.command),
  PROMPT: (r) => join(r.title, r.useCase, r.model, r.content),
  PROJECT_DOC: (r) => join(r.title, r.content),
};

export const buildPreview: Record<ResourceType, (row: Row) => string> = {
  SNIPPET: (r) => preview(r.code) || preview(r.description),
  BOOKMARK: (r) => preview(r.description) || preview(r.url),
  NOTE: (r) => preview(r.content),
  COMMAND: (r) => preview(r.command) || preview(r.description),
  PROMPT: (r) => preview(r.content) || preview(r.useCase),
  PROJECT_DOC: (r) => preview(r.content),
};
