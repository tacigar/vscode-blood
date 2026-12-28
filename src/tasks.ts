import * as path from "node:path";
import * as vscode from "vscode";
import { requireExecutable } from "./config.ts";
import { findProjectRoot } from "./project.ts";

interface BloodTaskDefinition extends vscode.TaskDefinition {
  command: string;
  args?: string[];
  cwd?: string;
}

const MATCHERS: Record<string, string[]> = {
  lint: ["$blood", "$blood-lint"],
  test: ["$blood", "$blood-test"],
};

/** Offers check, test, lint and build for every project in the window. */
export class BloodTaskProvider implements vscode.TaskProvider {
  async provideTasks(): Promise<vscode.Task[]> {
    const roots = await findProjectRoots();
    if (roots.length === 0) return [];
    const executable = requireExecutable();
    if (!executable) return [];
    return roots.flatMap((root) =>
      ["check", "test", "lint", "build"].map((command) => createTask(executable, root, command)),
    );
  }

  /** Completes a task from `tasks.json`, which has a definition but nothing to execute. */
  resolveTask(task: vscode.Task): vscode.Task | undefined {
    const definition = task.definition as BloodTaskDefinition;
    const folder = typeof task.scope === "object" ? task.scope : vscode.workspace.workspaceFolders?.[0];
    const executable = folder && requireExecutable();
    if (!executable) return undefined;
    const cwd = path.resolve(folder.uri.fsPath, definition.cwd ?? "");
    // VS Code only accepts the answer if it carries the very same definition.
    return createTask(executable, cwd, definition.command, definition.args, definition);
  }
}

export async function runBlood(root: string, command: string, args: string[] = []): Promise<void> {
  if (!vscode.workspace.isTrusted) {
    void vscode.window.showWarningMessage("Trust this workspace to run blood.");
    return;
  }
  const executable = requireExecutable();
  if (!executable) return;
  // The compiler reads files from disk.
  await vscode.workspace.saveAll(false);
  await vscode.tasks.executeTask(createTask(executable, root, command, args));
}

/** The project of the active file, or else one that the user picks. */
export async function chooseProjectRoot(): Promise<string | undefined> {
  const active = vscode.window.activeTextEditor?.document;
  if (active?.languageId === "blood" && active.uri.scheme === "file") {
    const root = findProjectRoot(active.uri.fsPath);
    if (root) return root;
  }
  const roots = await findProjectRoots();
  if (roots.length === 0) {
    void vscode.window.showWarningMessage("No workspace.blood or package.blood was found.");
    return undefined;
  }
  if (roots.length === 1) return roots[0];
  const picked = await vscode.window.showQuickPick(
    roots.map((root) => ({ label: vscode.workspace.asRelativePath(root), root })),
    { placeHolder: "Choose a Blood project" },
  );
  return picked?.root;
}

async function findProjectRoots(): Promise<string[]> {
  const manifests = await vscode.workspace.findFiles("**/{workspace,package}.blood", "**/{build,node_modules}/**");
  const roots = manifests.map((uri) => findProjectRoot(uri.fsPath)).filter((root) => root !== undefined);
  return [...new Set(roots)].sort();
}

function createTask(
  executable: string,
  root: string,
  command: string,
  args: string[] = [],
  definition?: BloodTaskDefinition,
): vscode.Task {
  const folder = vscode.workspace.getWorkspaceFolder(vscode.Uri.file(root));
  const cwd = folder ? path.relative(folder.uri.fsPath, root) : root;
  const label = [command, ...args].join(" ");
  const task = new vscode.Task(
    definition ?? { type: "blood", command, ...(args.length > 0 && { args }), ...(cwd && { cwd }) },
    folder ?? vscode.TaskScope.Workspace,
    cwd ? `${label} (${cwd})` : label,
    "blood",
    // No shell is involved, so test names need no quoting.
    new vscode.ProcessExecution(executable, [command, ...args], { cwd: root }),
    // Problem matchers resolve paths against the workspace folder, whatever the task's own folder is.
    // For a project in a subfolder they would point at files that don't exist.
    cwd ? [] : (MATCHERS[command] ?? ["$blood"]),
  );
  if (command === "test") task.group = vscode.TaskGroup.Test;
  if (command === "check" || command === "build") task.group = vscode.TaskGroup.Build;
  task.presentationOptions = { clear: true };
  return task;
}
