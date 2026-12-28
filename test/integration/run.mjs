// Runs suite.cjs inside a real VS Code, once with the project itself open and once with the folder
// above it. Needs Blood. VSCODE_PATH picks an installed VS Code
// instead of downloading one.
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { downloadAndUnzipVSCode, runTests } from "@vscode/test-electron";

const here = path.dirname(fileURLToPath(import.meta.url));
// The short name keeps VS Code's socket path under the system's limit.
const temp = mkdtempSync(path.join(process.platform === "win32" ? tmpdir() : "/tmp", "vsb-"));
try {
  const vscodeExecutablePath = process.env.VSCODE_PATH ?? (await downloadAndUnzipVSCode());
  const results = await Promise.allSettled(
    ["nested", "nested/app"].map((folder, index) => {
      const dir = path.join(temp, String(index));
      // Blood and VS Code write next to the files they open.
      cpSync(path.join(here, "../fixtures/nested"), path.join(dir, "nested"), { recursive: true });
      return runTests({
        vscodeExecutablePath,
        extensionDevelopmentPath: path.join(here, "../.."),
        extensionTestsPath: path.join(here, "suite.cjs"),
        launchArgs: [
          path.join(dir, folder),
          "--disable-workspace-trust",
          `--user-data-dir=${path.join(dir, "user")}`,
          `--extensions-dir=${path.join(dir, "extensions")}`,
        ],
      });
    }),
  );
  for (const result of results) {
    if (result.status === "rejected") {
      console.error(result.reason);
      process.exitCode = 1;
    }
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
