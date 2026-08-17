import type { CartridgeMeta } from "../kernel/types.js";

export const PROJECT_EXTENSION = ".bwproj";
export const PROJECT_FORMAT = "bitweaver-project";

export interface BitWeaverProject {
  format: typeof PROJECT_FORMAT;
  formatVersion: 1;
  id: string;
  title: string;
  description: string;
  template: string;
  updatedAt: string;
  cartridge: {
    meta: CartridgeMeta;
    source: string;
  };
  settings: {
    crt: boolean;
    sound: boolean;
  };
}

export function createProject(source: string, meta: CartridgeMeta, template = "custom"): BitWeaverProject {
  return {
    format: PROJECT_FORMAT,
    formatVersion: 1,
    id: crypto.randomUUID(),
    title: meta.name,
    description: meta.description,
    template,
    updatedAt: new Date().toISOString(),
    cartridge: { meta, source },
    settings: { crt: true, sound: true },
  };
}

export function serializeProject(project: BitWeaverProject): string {
  return JSON.stringify(project, null, 2);
}

export function parseProject(raw: string): BitWeaverProject {
  const parsed: unknown = JSON.parse(raw);
  if (!isProject(parsed)) throw new Error("This file is not a valid BitWeaver project.");
  return parsed;
}

function isProject(value: unknown): value is BitWeaverProject {
  if (!value || typeof value !== "object") return false;
  const project = value as Partial<BitWeaverProject>;
  return project.format === PROJECT_FORMAT
    && project.formatVersion === 1
    && typeof project.title === "string"
    && typeof project.cartridge?.source === "string"
    && typeof project.cartridge?.meta?.name === "string";
}

