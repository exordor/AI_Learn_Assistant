import { access, cp, mkdir, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";

export const LEGACY_EXPORT_DIR = "exports";
export const DEFAULT_SAMPLE_EXPORT_ID = "9781098176495-building-applications-with-ai-agents";

export function resolveExportDir({ cliExportDir = "", env = process.env, homeDir = homedir() } = {}) {
  const configured = cliExportDir || env.AI_LEARN_EXPORT_DIR || join(homeDir, "Documents", "AI_Learn_Assistant", "exports");
  const expanded = expandHome(configured, homeDir);
  return isAbsolute(expanded) ? resolve(expanded) : resolve(expanded);
}

export function resolveDefaultBookDir(exportDir) {
  return join(exportDir, DEFAULT_SAMPLE_EXPORT_ID);
}

export async function migrateLegacyExports({ legacyDir = LEGACY_EXPORT_DIR, exportDir } = {}) {
  if (!exportDir) throw new Error("exportDir is required");
  const sourceDir = resolve(legacyDir);
  const targetDir = resolve(exportDir);
  const result = {
    sourceDir,
    targetDir,
    copied: [],
    skipped: [],
    warnings: []
  };

  if (sourceDir === targetDir) return result;
  if (!(await pathExists(sourceDir))) return result;

  await mkdir(targetDir, { recursive: true });
  const entries = await readdir(sourceDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const source = join(sourceDir, entry.name);
    const target = join(targetDir, entry.name);
    if (await pathExists(target)) {
      result.skipped.push(entry.name);
      continue;
    }
    await cp(source, target, { recursive: true, errorOnExist: true, force: false });
    result.copied.push(entry.name);
  }
  return result;
}

function expandHome(value, homeDir) {
  const input = String(value || "");
  if (input === "~") return homeDir;
  if (input.startsWith("~/")) return join(homeDir, input.slice(2));
  return input;
}

async function pathExists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}
