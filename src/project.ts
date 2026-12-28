import { existsSync } from "node:fs";
import * as path from "node:path";

/**
 * Returns the folder that `blood` treats as the project of `file`: the nearest one above it with a
 * `workspace.blood`, or else the nearest one with a `package.blood`.
 */
export function findProjectRoot(file: string, exists: (path: string) => boolean = existsSync): string | undefined {
  let nearestPackage: string | undefined;
  let dir = path.dirname(file);
  while (true) {
    if (exists(path.join(dir, "workspace.blood"))) return dir;
    if (!nearestPackage && exists(path.join(dir, "package.blood"))) nearestPackage = dir;
    const parent = path.dirname(dir);
    if (parent === dir) return nearestPackage;
    dir = parent;
  }
}

/** Finds the `blood` executable: the configured one, then `PATH`, then the default install folder. */
export function findExecutable(
  configured: string,
  env: { path: string; home: string; platform: NodeJS.Platform },
  exists: (path: string) => boolean = existsSync,
): string | undefined {
  if (configured) {
    const expanded = configured.replace(/^~(?=$|[\\/])/, () => env.home);
    // A bare name is looked up in PATH by the operating system.
    return /[\\/]/.test(expanded) && !exists(expanded) ? undefined : expanded;
  }
  const name = env.platform === "win32" ? "blood.exe" : "blood";
  const dirs = env.path.split(path.delimiter).filter((dir) => path.isAbsolute(dir));
  return [...dirs, path.join(env.home, ".blood", "bin")].map((dir) => path.join(dir, name)).find((file) => exists(file));
}
