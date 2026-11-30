import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const findPackageRoot = (directory: string): string => {
  const parent = dirname(directory);
  const hasPackageJson = existsSync(join(directory, "package.json"));
  if (parent === directory || hasPackageJson) {
    return hasPackageJson ? directory : process.cwd();
  }
  return findPackageRoot(parent);
};

const moduleDir = dirname(fileURLToPath(import.meta.url));
const projectRootOverride = process.env.OPS_AGENT_PROJECT_ROOT;

export const projectRoot = projectRootOverride
  ? resolve(projectRootOverride)
  : findPackageRoot(moduleDir);

export const envFilePath = join(projectRoot, ".env");
export const dataDir = join(projectRoot, "data");
export const lancedbDir = join(projectRoot, ".lancedb");
